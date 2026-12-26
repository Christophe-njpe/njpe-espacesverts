/* L'accueil vivant : la photo prend un peu de profondeur, la brume glisse sur les collines, les palmes bougent.
   images/accueil-relief.webp guide l'effet : rouge = proximité, vert = brume possible, bleu = feuillage qui bouge.
   Si quoi que ce soit manque, la photo fixe reste en place. */
const SOMMET = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const COULEUR = `precision highp float;
varying vec2 v;uniform sampler2D photo,relief;uniform vec4 cadre;uniform vec2 regard;uniform float t,elan;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float nappe(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.62,1.2,-1.2,1.62)*p+7.1;a*=.5;}return s;}
void main(){
  vec2 u=cadre.xy+v*cadre.zw;u=.5+(u-.5)*(1.-.035*elan);
  vec2 c=u;for(int i=0;i<4;i++)c=u-regard*(texture2D(relief,c).r-.32);
  vec4 r=texture2D(relief,c);
  c.x+=(sin(t*.9+c.y*17.+c.x*7.)+.5*sin(t*2.1+c.y*41.))*.0011*r.b*elan;
  c.y+=sin(t*1.2+c.x*23.)*.0007*r.b*elan;
  vec3 k=texture2D(photo,c).rgb;
  vec2 q=c*vec2(3.4,6.6)-vec2(t*.045,-t*.006);
  float b=nappe(q+nappe(q*.6+t*.012)*1.1),voile=smoothstep(.34,.78,b)*r.g;
  k=mix(k,vec3(.80,.84,.84),voile*.84*elan);
  gl_FragColor=vec4(k,1.);
}`;

export async function animer(img, hero) {
  const toile = document.createElement("canvas"), gl = toile.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  const charger = src => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
  const [photo, relief] = await Promise.all([charger(img.currentSrc || img.src), charger("images/accueil-relief.webp")]);
  const prog = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, COULEUR]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  [photo, relief].forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(U(i ? "relief" : "photo"), i); });
  const uCadre = U("cadre"), uRegard = U("regard"), uT = U("t"), uElan = U("elan");

  /* Même cadrage que la photo (object-fit: cover) */
  const cadrer = () => {
    const w = img.clientWidth, h = img.clientHeight, d = Math.min(devicePixelRatio || 1, 1.5, 1900 / w); if (!w || !h) return;
    toile.width = w * d; toile.height = h * d; gl.viewport(0, 0, toile.width, toile.height);
    const s = Math.max(w / photo.naturalWidth, h / photo.naturalHeight), vw = w / (photo.naturalWidth * s), vh = h / (photo.naturalHeight * s), [px, py] = getComputedStyle(img).objectPosition.split(" ").map(x => parseFloat(x) / 100);
    gl.uniform4f(uCadre, (1 - vw) * px, (1 - vh) * py, vw, vh);
  };
  let vu = true, b = 0, der = performance.now(), t = 0, x = 0, y = 0, vx = 0, vy = 0;
  const image = m => {
    b = 0; const dt = Math.min(.05, (m - der) / 1000); der = m; t += dt; const k = Math.min(1, dt * 2.6), e = Math.min(1, t / 4), elan = e * e * (3 - 2 * e), // on part exactement de la photo fixe
      bas = Math.min(1, scrollY / hero.offsetHeight);
    x += (vx - x) * k; y += (vy - y) * k;
    gl.uniform2f(uRegard, (x + Math.sin(t * .22) * .4) * .013 * elan, (y * .5 + bas * 1.5 + Math.sin(t * .17) * .2) * .011 * elan); gl.uniform1f(uT, t); gl.uniform1f(uElan, elan); gl.drawArrays(gl.TRIANGLES, 0, 3);
    toile.style.transform = `translateY(${(scrollY * .14).toFixed(1)}px)`;
    if (vu) b = requestAnimationFrame(image);
  };
  hero.addEventListener("pointermove", e => { if (e.pointerType === "mouse") { vx = e.clientX / innerWidth * 2 - 1; vy = e.clientY / innerHeight * 2 - 1; } });
  hero.addEventListener("pointerleave", () => { vx = vy = 0; });
  toile.className = "vivant"; toile.setAttribute("aria-hidden", "true"); img.after(toile); new ResizeObserver(cadrer).observe(img); cadrer(); image(der);
  new IntersectionObserver(e => { vu = e[e.length - 1].isIntersecting; if (vu && !b) { der = performance.now(); b = requestAnimationFrame(image); } }).observe(hero);
  requestAnimationFrame(() => toile.classList.add("pret"));
}
