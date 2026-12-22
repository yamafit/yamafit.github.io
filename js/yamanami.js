// ホームの鳥瞰図：カテゴリ（ブランド）の点数を山の高さにした立体の山並み。札を押すとその種類の一覧へ。
// 地形は tools/terrain/build.py、札は tools/build-map.mjs が作る。空の色は日本時間、雪の量は月で変わる。
// WebGL2 が使えない・動きを減らす設定の端末でも、札のリンクはそのまま使える。
(() => {
  const stage = document.getElementById("yama");
  if (!stage) return;
  const cv = stage.querySelector("canvas");
  const sets = { kinds: stage.querySelector('[data-set="kinds"]'), brands: stage.querySelector('[data-set="brands"]') };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const qs = new URLSearchParams(location.search);
  const now = new Date(Date.now() + 9 * 3600e3);
  const hour = qs.has("h") ? +qs.get("h") : now.getUTCHours() + now.getUTCMinutes() / 60;
  const month = qs.has("m") ? +qs.get("m") : now.getUTCMonth() + 1;

  // 時間帯の色（空の上・空の下・光・影・かすみ・雲・太陽の向き）
  const SKY = {
    dawn:  { top: "#33508F", mid: "#8E8FBE", low: "#F6C9A8", sun: [1.0, .42, .25], light: [1.08, .93, .82], shade: [.50, .52, .74], haze: [.93, .80, .76], cloud: [.99, .93, .89] },
    day:   { top: "#1B62AE", mid: "#5FA6D6", low: "#D3EAF3", sun: [-.95, .62, .30], light: [1.05, 1.05, 1.02], shade: [.47, .60, .84], haze: [.77, .88, .94], cloud: [1, 1, 1] },
    dusk:  { top: "#25306E", mid: "#8A5B8C", low: "#F5A467", sun: [-1.0, .34, .2], light: [1.1, .82, .66], shade: [.42, .40, .66], haze: [.88, .64, .58], cloud: [.98, .86, .82] },
    night: { top: "#0C1B44", mid: "#1B3670", low: "#4C6FA6", sun: [.6, .8, .3], light: [.62, .72, .98], shade: [.25, .33, .58], haze: [.25, .36, .60], cloud: [.55, .66, .86] },
  };
  const phase = hour < 4.5 || hour >= 18.5 ? "night" : hour < 7.5 ? "dawn" : hour < 15.5 ? "day" : "dusk";
  const sky = SKY[phase];
  stage.closest(".hero").dataset.sky = phase;
  for (const k of ["top", "mid", "low"]) stage.closest(".hero").style.setProperty("--sky-" + k, sky[k]);
  // 雪の下がり具合（0＝山頂だけ、1＝麓まで）。北アルプスの季節感に合わせたおおまかな値
  const snow = [.70, .72, .62, .48, .32, .16, .04, .0, .0, .18, .40, .60][month - 1];

  const gl = cv.getContext("webgl2", { preserveDrawingBuffer: qs.has("flat"), antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) { stage.classList.add("is-flat"); return; }

  const VS = `#version 300 es
  precision highp float; in vec2 a; uniform sampler2D A,B; uniform mat4 M; uniform vec3 S; uniform float T; uniform float R; out vec2 uv; out float H; out float D;
  float mo(float x){return smoothstep(0.,1.,clamp(T*1.7-x*.7,0.,1.));}
  void main(){ uv=a; float h=mix(texture(A,a).r,texture(B,a).r,mo(a.x)); h*=smoothstep(0.,1.,clamp(R*1.8-abs(a.x-.5)*1.2,0.,1.)); H=h;
    vec4 p=M*vec4((a.x-.5)*4.*S.x,h*S.y,(a.y-.5)*2.*S.z,1.); D=p.w; gl_Position=p; }`;
  const FS = `#version 300 es
  precision highp float; in vec2 uv; in float H; in float D; out vec4 o;
  uniform sampler2D A,B; uniform vec3 S,SUN,LI,SH,HZ,CL; uniform float T,R,SN,TM,NEAR,FAR,TR;
  float mo(float x){return smoothstep(0.,1.,clamp(T*1.7-x*.7,0.,1.));}
  vec2 hh(vec2 p){return mix(texture(A,p).rg,texture(B,p).rg,mo(p.x));}
  float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.28+n2(p*4.3+7.)*.14+n2(p*8.7)*.08;}
  vec3 nrm(vec2 p,float e){vec2 t=vec2(e/704.,e/352.);float x=(hh(p+vec2(t.x,0)).r-hh(p-vec2(t.x,0)).r)/(8.*t.x*S.x),z=(hh(p+vec2(0,t.y)).r-hh(p-vec2(0,t.y)).r)/(4.*t.y*S.z);return normalize(vec3(-x*S.y,1.,-z*S.y));}
  void main(){
    vec3 na=nrm(uv,1.3),nb=nrm(uv,5.); vec3 n=normalize(na*.72+nb*.5); vec3 s=normalize(SUN);
    float l=dot(n,s); float w=fwidth(l)*.8+.035;
    // 版画のように、光を3段の面に分ける
    float t1=smoothstep(.20-w,.20+w,l), t2=smoothstep(.54-w,.54+w,l), t3=smoothstep(.78-w,.78+w,l);
    float tone=.0+.46*t1+.34*t2+.20*t3;
    float h=H; float nz=fb(uv*vec2(26.,13.));
    vec3 foot=vec3(.36,.60,.42), hill=vec3(.18,.46,.44), rock=vec3(.22,.36,.60), top=vec3(.36,.47,.70);
    vec3 c=mix(foot,hill,smoothstep(.05,.20,h+nz*.08)); c=mix(c,rock,smoothstep(.18,.38,h+nz*.10)); c=mix(c,top,smoothstep(.5,.9,h));
    c*=mix(SH*.86,LI*1.10,tone);
    // 雪：高い所・なだらかな所ほど残る
    float line=mix(.92,.10,SN); float sl=na.y; float sw=smoothstep(line-.02,line+.07,h+(nz-.5)*.20+(sl-.55)*.55);
    vec3 snowc=mix(SH*vec3(1.02,1.08,1.08)+vec3(.02,.03,.05),vec3(1.)*mix(LI,vec3(1.),.45),clamp(tone,0.,1.));
    c=mix(c,snowc,sw*.97);
    // 登山道
    float tr=hh(uv).g; float tl=smoothstep(.58,.76,tr)*step(uv.x,TR)*(1.-smoothstep(.0,.25,T)*(1.-smoothstep(.75,1.,T)));
    c=mix(c,vec3(.89,.24,.13),tl);
    // 遠くほど、かすむ
    float dz=clamp((D-NEAR)/(FAR-NEAR),0.,1.); c=mix(c,HZ,pow(dz,1.7)*.62);
    // 谷を埋める雲海（ゆっくり流れる）
    float cn=fb(uv*vec2(9.,5.)+vec2(TM*.012,TM*.004))+.35*fb(uv*vec2(22.,12.)-vec2(TM*.02,0.));
    float lv=.055+.10*smoothstep(.62,1.,uv.y)+.05*smoothstep(.3,0.,uv.y); float cl=smoothstep(.0,.085,lv+(cn-.62)*.24-h);
    c=mix(c,CL*(.93+.09*cn),cl*.96);
    float ed=smoothstep(0.,.05,uv.x)*smoothstep(1.,.95,uv.x)*smoothstep(1.,.93,uv.y)*smoothstep(0.,.05,uv.y);
    o=vec4(c*ed,ed);
  }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  let pr;
  try {
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  } catch (e) { console.warn(e); stage.classList.add("is-flat"); return; }
  gl.useProgram(pr);
  const U = {}; for (const k of ["A", "B", "M", "S", "SUN", "LI", "SH", "HZ", "CL", "T", "R", "SN", "TM", "NEAR", "FAR", "TR"]) U[k] = gl.getUniformLocation(pr, k);
  const small = Math.min(innerWidth, 900) < 700;
  const GX = small ? 300 : 440, GY = small ? 170 : 240;
  const vb = new Float32Array(GX * GY * 2); let k = 0;
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { vb[k++] = x / (GX - 1); vb[k++] = y / (GY - 1); }
  const ib = new Uint32Array((GX - 1) * (GY - 1) * 6); k = 0;
  for (let y = 0; y < GY - 1; y++) for (let x = 0; x < GX - 1; x++) { const i = y * GX + x; ib[k++] = i; ib[k++] = i + GX; ib[k++] = i + 1; ib[k++] = i + 1; ib[k++] = i + GX; ib[k++] = i + GX + 1; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
  const la = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);

  const tex = {}, height = {};
  const load = (name) => (tex[name] ||= new Promise((ok, ng) => {
    const im = new Image(); im.onerror = ng; im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, im.width, im.height).data, f = new Float32Array(im.width * im.height * 2);
      for (let i = 0, j = 0; i < d.length; i += 4) { f[j++] = (d[i] * 256 + d[i + 1]) / 65535; f[j++] = d[i + 2] / 255; }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, im.width, im.height, 0, gl.RG, gl.FLOAT, f);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      ok(t);
    }; im.src = `img/map/${name}.png?v=1`;
  }));

  // 行列
  const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let q = 0; q < 4; q++) s += a[q * 4 + j] * b[i * 4 + q]; r[i * 4 + j] = s; } return r; };
  const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); };
  const look = (e, c) => { const nn = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nn(e.map((x, i) => x - c[i])), x = nn(cr([0, 1, 0], z)), y = cr(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, e), -dt(y, e), -dt(z, e), 1]); };

  let W = 0, Hh = 0, scale = [1, 1, 1], fov = .6, base = { d: 4, y: 2, ty: .3 };
  const fit = () => {
    const r = stage.getBoundingClientRect(); W = r.width; Hh = r.height; const dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); gl.viewport(0, 0, cv.width, cv.height);
    const a = W / Hh; const p = Math.max(0, Math.min(1, (1.9 - a) / 1.2)); // 0＝横長、1＝縦長
    scale = [1 - .50 * p, 1.02 + .18 * p, 1.05 - .10 * p]; fov = .56 + .10 * p;
    const halfW = 2 * scale[0] * (.86 + .06 * p); base.d = halfW / (Math.tan(fov / 2) * a) + .25; base.y = (.50 - .06 * p) * base.d; base.ty = (.50 + .02 * p) * scale[1];
    dirty = true;
  };
  let yaw = 0, tyaw = 0, morph = 0, tmorph = 0, rise = calm ? 1 : 0, trail = calm ? 1 : 0, scroll = 0, dirty = true, vis = true, ready = false, t0 = performance.now(), last = 0;
  const peaks = {};
  let mode = "kinds";
  const MAXYAW = .42;

  const place = (M) => {
    for (const [name, box] of Object.entries(sets)) {
      const on = name === mode; const show = on && Math.abs(morph - (name === "brands" ? 1 : 0)) < .35 && rise > .55;
      box.classList.toggle("is-on", show); if (!peaks[name]) continue;
      const tags = [...box.children]; const pts = [];
      tags.forEach((el) => { const p = peaks[name][el.dataset.key]; if (!p) { el.hidden = true; return; }
        const v = [(p.x - .5) * 4 * scale[0], p.h * scale[1], (p.y - .5) * 2 * scale[2], 1]; const o = [0, 0, 0, 0];
        for (let i = 0; i < 4; i++) o[i] = M[i] * v[0] + M[4 + i] * v[1] + M[8 + i] * v[2] + M[12 + i];
        pts.push({ el, x: (o[0] / o[3] * .5 + .5) * W, y: (.5 - o[1] / o[3] * .5) * Hh }); });
      // 札が重ならないように、近い札どうしを左右に少しずつよける（棒は頂上を指したまま）
      pts.sort((a, b) => a.x - b.x); const w = pts.length ? pts[0].el.offsetWidth + (W < 560 ? 4 : 10) : 40; const X = pts.map((p) => p.x);
      for (let it = 0; it < 30; it++) for (let i = 1; i < X.length; i++) { const g = w - (X[i] - X[i - 1]); if (g > 0) { X[i - 1] -= g / 2; X[i] += g / 2; } }
      const m = w / 2 + 2; for (let i = 0; i < X.length; i++) X[i] = Math.max(m + i * w, X[i]); for (let i = X.length - 1, c = 0; i >= 0; i--, c++) X[i] = Math.min(W - m - c * w, X[i]);
      pts.forEach((p, i) => { const lift = (W < 560 ? 22 : 30) + (i % 2) * (W < 560 ? 16 : 20); const top = Math.max(p.y - lift, p.el.offsetHeight + (W < 900 ? 8 : 76));
        p.el.style.transform = `translate(${X[i].toFixed(1)}px,${top.toFixed(1)}px) translate(-50%,-100%)`;
        const dx = p.x - X[i], dy = Math.max(6, p.y - top); p.el.style.setProperty("--len", Math.hypot(dx, dy).toFixed(1) + "px"); p.el.style.setProperty("--ang", (-Math.atan2(dx, dy)).toFixed(3) + "rad"); });
    }
  };

  const draw = (ms) => {
    const e = [Math.sin(yaw) * base.d, base.y * (1 + scroll * .35), Math.cos(yaw) * base.d], M = mul(persp(fov, W / Hh, .1, 40), look(e, [0, base.ty - scroll * .1, .05]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.M, false, M); gl.uniform3fv(U.S, scale);
    const cs = Math.cos(yaw * .0), s = sky.sun; gl.uniform3f(U.SUN, s[0] * cs, s[1], s[2]);
    gl.uniform3fv(U.LI, sky.light); gl.uniform3fv(U.SH, sky.shade); gl.uniform3fv(U.HZ, sky.haze); gl.uniform3fv(U.CL, sky.cloud);
    gl.uniform1f(U.T, morph); gl.uniform1f(U.R, rise); gl.uniform1f(U.SN, snow); gl.uniform1f(U.TM, calm ? 20 : (ms - t0) / 1000 + 20); gl.uniform1f(U.TR, trail);
    const dist = Math.hypot(...e); gl.uniform1f(U.NEAR, dist - 1.1); gl.uniform1f(U.FAR, dist + 1.4);
    gl.drawElements(gl.TRIANGLES, ib.length, gl.UNSIGNED_INT, 0); place(M);
  };
  const bind = async (a, b) => { const [x, y] = await Promise.all([load(a), load(b)]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(U.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, y); gl.uniform1i(U.B, 1); };

  const loop = (ms) => {
    requestAnimationFrame(loop);
    if (!vis || !ready || document.hidden) return;
    const dt = Math.min(.05, (ms - last) / 1000 || .016);
    const moving = dirty || Math.abs(tyaw - yaw) > .0004 || Math.abs(tmorph - morph) > .001 || rise < 1 || trail < 1;
    if (!moving && (calm || ms - last < 48)) return; // 止まっているときは、雲だけを毎秒20回ほどで動かす
    last = ms; dirty = false;
    yaw += (tyaw - yaw) * Math.min(1, dt * 7);
    if (calm) { morph = tmorph; yaw = tyaw; } else { const s = Math.sign(tmorph - morph); morph = s > 0 ? Math.min(tmorph, morph + dt / 1.1) : s < 0 ? Math.max(tmorph, morph - dt / 1.1) : morph; }
    if (rise < 1) rise = Math.min(1, rise + dt / 1.5); else if (trail < 1) trail = Math.min(1, trail + dt / 2.4);
    draw(ms);
  };

  fetch("data/map-peaks.json").then((r) => r.json()).then(async (d) => {
    for (const n of ["kinds", "brands"]) peaks[n] = Object.fromEntries(d[n].map((p) => [p.key, p]));
    await bind("kinds", "kinds"); fit(); ready = true; stage.classList.add("is-3d"); t0 = performance.now(); draw(t0); requestAnimationFrame(loop);
  }).catch((e) => { console.warn(e); stage.classList.add("is-flat"); });

  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; dirty = true; }).observe(stage);
  addEventListener("scroll", () => { const v = Math.max(0, Math.min(1, scrollY / (innerHeight || 1))); if (v !== scroll && !calm) { scroll = v; dirty = true; } }, { passive: true });

  // 横になぞると、見る向きが変わる（縦のスクロールはそのまま）
  let drag = null;
  stage.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y0: tyaw, moved: false, id: e.pointerId }; });
  addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6 && !drag.moved) { drag.moved = true; stage.classList.add("is-drag"); } if (drag.moved) tyaw = Math.max(-MAXYAW, Math.min(MAXYAW, drag.y0 - dx / W * 1.3)); });
  const end = () => { if (drag && drag.moved) setTimeout(() => stage.classList.remove("is-drag"), 0); drag = null; };
  addEventListener("pointerup", end); addEventListener("pointercancel", end);
  stage.addEventListener("click", (e) => { if (stage.classList.contains("is-drag")) { e.preventDefault(); e.stopPropagation(); } }, true);
  stage.addEventListener("dragstart", (e) => e.preventDefault());

  // 種類 ⇄ ブランド：山並みが組みかわる
  const btns = [...document.querySelectorAll("[data-yama-mode]")];
  btns.forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.yamaMode === mode) return;
    btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const to = b.dataset.yamaMode; await bind("kinds", "brands").catch(() => {});
    mode = to; tmorph = to === "brands" ? 1 : 0; dirty = true;
    if (window.gtag) try { gtag("event", "map_mode", { mode: to }); } catch {}
  }));
})();
