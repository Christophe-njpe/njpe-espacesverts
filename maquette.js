/* Maquette 3D du terrain : herbe, haies et arbre passent de la friche à l'entretenu, puis le soir tombe.
   const m = await creer(canvas, { anime, film, surImage });
   m.regler("herbe"|"haies"|"arbre", true|false)  un bouton prend la main
   m.film(0..1)                                   le défilement de la page mène la scène
   surImage({ herbe, haies, arbre, soir }, p)     appelé quand l'image change */
import * as T from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js";

const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LX = 12, LZ = 8;                       // dimensions du terrain
const MAISON = { x: 1.9, z: -1.35, w: 4.5, d: 2.7, h: 1.62 };
const ARBRE = { x: -3.5, z: -2.3 };

export async function creer(canvas, { anime = true, film = false, surImage = () => {} } = {}) {
  const petit = Math.min(innerWidth, screen.width) < 760, r = alea(12);
  const rendu = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  let finesse = petit ? 1.6 : 1.8;
  const densite = () => rendu.setPixelRatio(Math.max(.8, Math.min(devicePixelRatio || 1, finesse, Math.sqrt((petit ? 9e5 : 3e6) / Math.max(1, canvas.clientWidth * canvas.clientHeight)))));
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.12;
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 170);

  /* Lumière de fin de journée, et un ciel simple pour les reflets */
  {
    const ciel = new T.Scene(), g = new T.SphereGeometry(20, 24, 16), c = [], p = g.attributes.position, a = new T.Color();
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 20; a.set(h > 0 ? "#bcd6e2" : "#33402f").lerp(new T.Color(h > 0 ? "#f3dcae" : "#6d6b4c"), Math.pow(1 - Math.abs(h), 3)); c.push(a.r, a.g, a.b); }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    ciel.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(ciel, .04).texture; pm.dispose();
  }
  const soleil = new T.DirectionalLight("#ffdca6", 3.7); soleil.position.set(-8.5, 8.2, 6.5); soleil.castShadow = true;
  soleil.shadow.mapSize.set(petit ? 1024 : 2048, petit ? 1024 : 2048); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .03; soleil.shadow.radius = 5;
  Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 30 });
  scene.add(soleil);
  const contre = new T.DirectionalLight("#9fd0c0", .9); contre.position.set(7, 5, -9); scene.add(contre);

  const monde = new T.Group(); scene.add(monde);
  const matieres = [], std = (color, o = {}) => { const m = new T.MeshStandardMaterial({ color, roughness: .85, envMapIntensity: .55, ...o }); matieres.push([m, m.envMapIntensity]); return m; };
  const boite = (w, h, d, m, x, y, z, parent = monde) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b; };
  const U = { vent: { value: 0 }, herbe: { value: -.15 }, haies: { value: -.15 } };

  const ombre = new T.ShadowMaterial({ opacity: .42 });

  /* Socle de latérite, la terre rouge de Guyane */
  {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#1f160e"); g.addColorStop(.12, "#3a2214"); g.addColorStop(.25, "#7d3b22"); g.addColorStop(.62, "#93482a"); g.addColorStop(1, "#5c2817");
    x.fillStyle = g; x.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 5200; i++) { const y = r() * 128; x.fillStyle = `rgba(${r() > .5 ? "255,190,140" : "30,8,2"},${r() * .16})`; x.fillRect(r() * 1024, y, 2 + r() * 16, 1 + r() * 2.2); }
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(226,178,140,${.15 + r() * .3})`; x.beginPath(); x.ellipse(r() * 1024, 40 + r() * 84, 2 + r() * 7, 1.5 + r() * 4, r() * 3, 0, 7); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
    const terre = std("#ffffff", { map: t, bumpMap: t, bumpScale: 1.5, roughness: 1 });
    const s = new T.Mesh(new T.BoxGeometry(LX, 1.05, LZ), [terre, terre, std("#3c2415"), std("#3c2415"), terre, terre]);
    s.position.y = -.53; s.castShadow = s.receiveShadow = true; monde.add(s);
    const sol = new T.Mesh(new T.PlaneGeometry(60, 60), ombre); sol.rotation.x = -Math.PI / 2; sol.position.y = -1.5; sol.receiveShadow = true; scene.add(sol);
  }

  /* Matière végétale : normales douces, vent, et front de coupe qui balaie le terrain */
  let numero = 0;
  const vegetal = (mat, { coupe, corps, couleur = "", tete = "" }) => {
    const cle = "vegetal" + numero++; mat.customProgramCacheKey = () => cle; // un programme par matière
    mat.onBeforeCompile = s => {
      s.uniforms.uVent = U.vent; s.uniforms.uCoupe = coupe;
      s.vertexShader = "uniform float uVent,uCoupe;\nattribute vec4 aA;\nattribute vec3 aN;\nvarying float vH,vK;\nvarying vec3 vP;\n" + s.vertexShader
        .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\ntransformedNormal=normalize(mix(transformedNormal,normalMatrix*aN,.8));")
        .replace("#include <begin_vertex>", "vec3 transformed=vec3(position);\nvH=position.y;\nvK=smoothstep(0.,.07,uCoupe-aA.x);\n" + corps + "\nvP=(instanceMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = "varying float vH,vK;\nvarying vec3 vP;\n" + tete + s.fragmentShader
        .replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + couleur);
    };
    return mat;
  };
  const semis = [], semer = (geo, mat, liste) => {
    for (let i = liste.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [liste[i], liste[j]] = [liste[j], liste[i]]; } // mélangé : on peut en dessiner moins sans trou
    const m = new T.InstancedMesh(geo, mat, liste.length), o = new T.Object3D(), A = new Float32Array(liste.length * 4), N = new Float32Array(liste.length * 3), c = new T.Color();
    liste.forEach((l, i) => { o.position.set(...l.p); if (l.q) o.quaternion.copy(l.q); else o.rotation.set(...(l.r || [0, 0, 0])); o.scale.set(...(Array.isArray(l.s) ? l.s : [l.s, l.s, l.s])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(l.c)); A.set(l.a, i * 4); N.set(l.n || [0, 1, 0], i * 3); });
    geo.setAttribute("aA", new T.InstancedBufferAttribute(A, 4)); geo.setAttribute("aN", new T.InstancedBufferAttribute(N, 3));
    m.frustumCulled = false; m.receiveShadow = true; monde.add(m); semis.push(m); return m;
  };

  /* Sol : terre sombre sous la friche, terrain ras et naturel une fois débroussaillé (pas de bandes : la tonte n'est pas proposée) */
  {
    const m = std("#ffffff", { roughness: 1 }); m.customProgramCacheKey = () => "sol";
    m.onBeforeCompile = s => {
      s.uniforms.uCoupe = U.herbe;
      s.vertexShader = "varying vec3 vS;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvS=position;");
      s.fragmentShader = "uniform float uCoupe;varying vec3 vS;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float k=smoothstep(0.,.07,uCoupe-(vS.x/${LX}.+.5));float b=.5+.5*sin(vS.x*1.3+sin(vS.y*1.9)*1.4)*cos(vS.y*1.5+vS.x*.7);
        diffuseColor.rgb=mix(vec3(.020,.036,.010),mix(vec3(.045,.112,.020),vec3(.080,.172,.034),b),k);`);
    };
    const g = new T.PlaneGeometry(LX, LZ); const p = new T.Mesh(g, m); p.rotation.x = -Math.PI / 2; p.position.y = .001; p.receiveShadow = true; monde.add(p);
  }

  const HAIES = [[-5.55, -.75, 3.35, .62, 1.02], [.75, 5.55, 3.35, .62, 1.02], [-5.55, -5.0, -3.6, 0, 0]].slice(0, 2);
  const BOULES = [[-.98, 1.35, .46], [1.0, 1.35, .46]];
  const dallesX = 0.02, dalle = (x, z) => Math.abs(x - dallesX) < .62 && z > .55;
  const maison = (x, z) => x > MAISON.x - MAISON.w / 2 - .2 && x < MAISON.x + MAISON.w / 2 + .2 && z > MAISON.z - MAISON.d / 2 - .1 && z < MAISON.z + MAISON.d / 2 + 1.05;

  /* Herbe */
  {
    const seg = petit ? 3 : 4, g = new T.PlaneGeometry(1, 1, 1, seg), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5; p.setXYZ(i, p.getX(i) * (1 - Math.pow(y, 1.6)), y, 0); }
    const l = [], n = petit ? 11000 : 30000, teintes = ["#47742c", "#3a672a", "#5f8436", "#7a9347", "#2c5a28", "#9a9a55"];
    while (l.length < n) {
      const x = (r() - .5) * (LX - .08), z = (r() - .5) * (LZ - .08);
      if (maison(x, z) || dalle(x, z) && r() < .93) continue;
      const touffe = .55 + .45 * Math.sin(x * 1.7 + Math.sin(z * 2.1) * 1.3) * Math.cos(z * 1.3 + x * .4);
      const h = (.34 + r() * .62) * (.55 + touffe * .85);
      l.push({ p: [x, 0, z], r: [0, r() * 6.283, 0], s: [petit ? .072 : .05, 1, 1], c: teintes[r() * 6 | 0], a: [x / LX + .5, h, .07 + r() * r() * .13, (r() - .3) * .7] });
    }
    semer(g, vegetal(std("#ffffff", { side: T.DoubleSide, roughness: .7 }), {
      coupe: U.herbe,
      corps: `float ha=mix(aA.y,aA.z,vK);float v=sin(uVent*1.6+instanceMatrix[3].x*.9+instanceMatrix[3].z*.7)*.10+sin(uVent*3.1+instanceMatrix[3].x*2.3)*.03;
        transformed.y*=ha;transformed.z+=vH*vH*(aA.w*ha+v*ha*1.3);transformed.x*=mix(1.25,.8,vK);`,
      couleur: `float b=.5+.5*sin(vP.x*1.3-sin(vP.z*1.9)*1.4)*cos(vP.z*1.5-vP.x*.7);
        vec3 taille=mix(vec3(.088,.190,.036),vec3(.128,.252,.058),b);
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(.16,1.25,vH),taille*mix(.55,1.15,vH),vK);`
    }), l);
  }

  /* Haies et boules : feuilles posées sur la forme, rejets qui dépassent avant la taille */
  {
    const g = new T.BufferGeometry(); // petite feuille pliée
    g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, -.34, .5, .1, 0, .5, 0, 0, 1, .06, .34, .5, .1], 3)); g.setIndex([0, 2, 1, 1, 2, 3, 0, 4, 2, 2, 4, 3]); g.computeVertexNormals();
    const l = [], teintes = ["#1f5a2c", "#2b6d33", "#3b8039", "#4f9443", "#6cab4e", "#184a26"], q = new T.Quaternion(), haut = new T.Vector3(0, 1, 0), v = new T.Vector3();
    const feuille = (x, y, z, n, taille, exces, clair = 0) => {
      v.set(n[0] + (r() - .5) * 1.7, n[1] + (r() - .5) * 1.7 + .35, n[2] + (r() - .5) * 1.7).normalize();
      l.push({ p: [x, y, z], q: q.clone().setFromUnitVectors(haut, v), s: taille, c: teintes[Math.min(5, Math.max(0, (r() * 4.6 + clair) | 0))], a: [x / LX + .5, exces, r() * 6, 0], n });
    };
    const D = petit ? 430 : 980, noyau = std("#143a1e", { roughness: 1 });
    for (const [x0, x1, z, e, h] of HAIES) {
      const w = x1 - x0; boite(w - .08, h - .05, e - .08, noyau, (x0 + x1) / 2, h / 2 - .02, z);
      const face = (aire, f) => { for (let i = 0; i < aire * D; i++) f(); };
      face(w * e * 1.25, () => feuille(x0 + r() * w, h - .05, z + (r() - .5) * e, [0, 1, 0], .085 + r() * .05, 0, 1.2));
      face(w * h, () => feuille(x0 + r() * w, r() * h, z + e / 2 - .04, [0, 0, 1], .085 + r() * .05, 0));
      face(w * h * .6, () => feuille(x0 + r() * w, r() * h, z - e / 2 + .04, [0, 0, -1], .09 + r() * .05, 0));
      for (const s of [-1, 1]) face(e * h, () => feuille(s < 0 ? x0 + .04 : x1 - .04, r() * h, z + (r() - .5) * e, [s, 0, 0], .085 + r() * .05, 0));
      for (let i = 0; i < w * (petit ? 13 : 24); i++) { // rejets
        const x = x0 + r() * w, zz = z + (r() - .5) * e * 1.1, H = .16 + Math.pow(r(), 1.7) * .85, dx = (r() - .5) * .5, dz = (r() - .5) * .55;
        for (let t = 0; t < 1; t += .085 / H) feuille(x + dx * t * H + (r() - .5) * .05, h - .04 + H * t, zz + dz * t * H + (r() - .5) * .05, [dx, .8, dz + .3], .1 + r() * .06, 1, 1 + t);
      }
      face(w * h * .22, () => feuille(x0 + r() * w, .12 + r() * h * .95, z + e / 2 + r() * .22, [0, .4, 1], .11 + r() * .06, 1, .8));
    }
    for (const [x, z, R] of BOULES) {
      const s = new T.Mesh(new T.SphereGeometry(R - .05, 20, 14), noyau); s.position.set(x, R * .93, z); s.castShadow = true; monde.add(s);
      for (let i = 0; i < 12.6 * R * R * D; i++) { const u = r() * 2 - 1, t = r() * 6.283, k = Math.sqrt(1 - u * u), n = [k * Math.cos(t), u, k * Math.sin(t)]; feuille(x + n[0] * (R - .04), R * .93 + n[1] * (R - .04), z + n[2] * (R - .04), n, .08 + r() * .045, 0, u > .2 ? 1 : 0); }
      for (let i = 0; i < (petit ? 90 : 200); i++) { const u = r() * 1.3 - .3, t = r() * 6.283, k = Math.sqrt(Math.max(0, 1 - u * u)), n = [k * Math.cos(t), u, k * Math.sin(t)], e = R + r() * r() * .42; feuille(x + n[0] * e, R * .93 + n[1] * e, z + n[2] * e, n, .1 + r() * .05, 1, 1); }
    }
    semer(g, vegetal(std("#ffffff", { side: T.DoubleSide, roughness: .55 }), {
      coupe: U.haies,
      corps: "transformed*=mix(1.,1.-vK,step(.5,aA.y));transformed.x+=sin(uVent*2.+aA.z)*.05*vH*step(.5,aA.y);",
      couleur: "diffuseColor.rgb*=mix(1.1,1.9,vH);diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.7,vP.y));"
    }), l);
    /* Le cordeau rouge */
    const rouge = std("#e0242b", { roughness: .4, emissive: "#d8232a", emissiveIntensity: .55 }), bois = std("#d9c39a");
    const fil = new T.Mesh(new T.CylinderGeometry(.014, .014, 11.62, 6), rouge); fil.rotation.z = Math.PI / 2; fil.position.set(0, 1.075, 3.69); monde.add(fil);
    for (const x of [-5.81, 5.81]) boite(.06, 1.3, .06, bois, x, .6, 3.69);
  }

  /* Allée de dalles */
  { const m = std("#cfc8b8", { roughness: .95 }); for (let i = 0; i < 6; i++) { const d = boite(.96 + r() * .08, .07, .44, m, dallesX + (r() - .5) * .05, .025, .92 + i * .56); d.rotation.y = (r() - .5) * .05; } }

  /* Lumières du soir : lampes de la véranda et fenêtres éclairées */
  const vitres = std("#14261d", { roughness: .2, metalness: .1, emissive: "#ff9232", emissiveIntensity: 0 }), lampe = new T.PointLight("#ff9a45", 0, 9, 1.3), halos = [], globes = std("#fff1d6", { emissive: "#ffc678", emissiveIntensity: 0 });
  {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,214,150,.95)"); g.addColorStop(.18, "rgba(255,176,92,.42)"); g.addColorStop(.5, "rgba(255,150,70,.1)"); g.addColorStop(1, "rgba(255,140,60,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c), z = MAISON.z + MAISON.d / 2 + .5; t.colorSpace = T.SRGBColorSpace;
    for (const lx of [-1.88, -.2, 1.05]) {
      const px = MAISON.x + lx; const b = new T.Mesh(new T.SphereGeometry(.055, 12, 10), globes); b.position.set(px, 1.44, z); monde.add(b); boite(.012, .16, .012, std("#3b2a1c"), px, 1.56, z);
      const h = new T.Sprite(new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); h.position.set(px, 1.44, z + .08); h.scale.setScalar(1.7); monde.add(h); halos.push(h.material);
    }
    lampe.position.set(MAISON.x - .6, 1.25, z + .75); monde.add(lampe);
  }

  /* Maison créole */
  {
    const M = new T.Group(); M.position.set(MAISON.x, 0, MAISON.z); monde.add(M);
    const { w, d, h } = MAISON, blanc = std("#f6f1e6", { roughness: .75 }), vert = std("#174a35", { roughness: .5 }), bois = std("#8a5f3c", { roughness: .7 });
    boite(w + .3, .2, d + 1.15, std("#b9b1a2"), 0, .1, .45, M); boite(w, h, d, blanc, 0, .2 + h / 2, 0, M);
    boite(w + .12, .05, .95, bois, 0, .22, d / 2 + .48, M);
    const f = d / 2 + .02, rien = vitres, latte = std("#256a4c");
    const porte = -1.88; // en face de l'allée
    for (const x of [-.75, .42, 1.55]) { boite(.42, .86, .03, rien, x, 1.05, f, M); for (const s of [-1, 1]) { const v = boite(.2, .9, .035, vert, x + s * .32, 1.05, f + .02, M); for (let i = 0; i < 9; i++) boite(.16, .02, .03, latte, x + s * .32, .68 + i * .092, f + .035, M); v.castShadow = false; } }
    boite(.56, 1.25, .04, vert, porte, .85, f, M); boite(.4, .5, .05, rien, porte, 1.1, f + .005, M);
    for (const z of [-.6, .55]) { boite(.03, .8, .44, rien, -w / 2 - .01, 1.08, z, M); for (const s of [-1, 1]) boite(.035, .86, .2, vert, -w / 2 - .02, 1.08, z + s * .33, M); }
    for (const x of [-2.18, -1.45, -.2, 1.05, 2.18]) boite(.085, 1.42, .085, blanc, x, .92, d / 2 + .88, M);
    boite(w - .02, .09, .09, blanc, 0, 1.6, d / 2 + .88, M);
    for (const [a, b] of [[-1.45, 2.18]]) { boite(b - a, .05, .05, blanc, (a + b) / 2, .74, d / 2 + .88, M); for (let x = a + .12; x < b; x += .13) boite(.025, .46, .025, blanc, x, .5, d / 2 + .88, M); }
    /* Toit de tôle rouge à deux pentes */
    const c = document.createElement("canvas"); c.width = 64; c.height = 4; const k = c.getContext("2d"), g = k.createLinearGradient(0, 0, 64, 0); for (const [o, v] of [[0, 0], [.2, 60], [.5, 255], [.8, 60], [1, 0]]) g.addColorStop(o, `rgb(${v},${v},${v})`); k.fillStyle = g; k.fillRect(0, 0, 64, 4);
    const ondes = new T.CanvasTexture(c); ondes.wrapS = ondes.wrapT = T.RepeatWrapping; ondes.anisotropy = 8;
    const tole = std("#8f1f1c", { roughness: .38, metalness: .35, bumpMap: ondes, bumpScale: .7, side: T.DoubleSide, envMapIntensity: .9 });
    const pan = (a, b, e, s) => { // a,b : égout ; e,s : faîte
      const P = [a, b, e, s].map(p => new T.Vector3(...p)), L = P[0].distanceTo(P[1]), u = p => new T.Vector3().subVectors(p, P[0]).dot(new T.Vector3().subVectors(P[1], P[0]).divideScalar(L)) * 5;
      const t = [0, 1, 2, 0, 2, 3], pos = [], uv = []; for (const i of t) { pos.push(P[i].x, P[i].y, P[i].z); uv.push(u(P[i]), P[i].y); }
      const b0 = new T.BufferGeometry(); b0.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); b0.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); b0.computeVertexNormals();
      const m = new T.Mesh(b0, tole); m.castShadow = m.receiveShadow = true; M.add(m);
    };
    const X = w / 2, Z = d / 2, y0 = 1.62, y1 = 2.02, y2 = 3.02;
    const A = [[-X - .34, y0, Z + 1.12], [X + .34, y0, Z + 1.12], [X + .34, y0 + .02, -Z - .34], [-X - .34, y0 + .02, -Z - .34]], B = [[-X + .1, y1, Z - .05], [X - .1, y1, Z - .05], [X - .1, y1, -Z + .1], [-X + .1, y1, -Z + .1]], F = [[-X + 1.35, y2, 0], [X - 1.35, y2, 0]];
    pan(A[0], A[1], B[1], B[0]); pan(A[1], A[2], B[2], B[1]); pan(A[2], A[3], B[3], B[2]); pan(A[3], A[0], B[0], B[3]);
    pan(B[0], B[1], F[1], F[0]); pan(B[1], B[2], F[1], F[1]); pan(B[2], B[3], F[0], F[1]); pan(B[3], B[0], F[0], F[0]);
    const ar = new T.Mesh(new T.CylinderGeometry(.045, .045, w - 2.7, 8), tole); ar.rotation.z = Math.PI / 2; ar.position.set(0, y2 + .01, 0); M.add(ar);
  }

  /* Branches coniques le long d'une courbe */
  const branche = (pts, r0, r1, mat, parent, seg = 14) => {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, seg, 1, 9), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= 9; j++) { const n = i * 10 + j; v.fromBufferAttribute(p, n).sub(o).multiplyScalar(k * (1 + .05 * Math.sin(j * 2.4 + i))).add(o); p.setXYZ(n, v.x, v.y, v.z); } }
    g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return c;
  };

  /* Palmiers royaux */
  {
    const l = [], gris = std("#b9b3a2", { roughness: .9 }), stipe = std("#5f9a3f", { roughness: .5 }), g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-.028, 0, 0, .028, 0, 0, .036, .45, .02, -.036, .45, .02, 0, 1, -.1], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); g.computeVertexNormals();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    for (const [x, z, H, t0] of [[-1.6, -3.2, 3.7, 0], [4.9, -3.2, 4.3, 1], [5.35, .9, 3.1, 2]]) {
      branche([[x, 0, z], [x + .03, H * .4, z], [x + .08, H, z + .03]], .15, .1, gris, monde, 18); const top = V(x + .08, H, z + .03);
      const s = new T.Mesh(new T.CylinderGeometry(.075, .115, .72, 12), stipe); s.position.set(top.x, H + .34, top.z); s.castShadow = true; monde.add(s);
      const nb = 13; for (let i = 0; i < nb; i++) {
        const a = i / nb * 6.283 + t0, m = .35 + r() * .5, L = 1.7 + r() * .35, d = V(Math.cos(a), 0, Math.sin(a));
        const c = new T.QuadraticBezierCurve3(V(top.x, H + .66, top.z), V(top.x, H + .66 + m * 1.25, top.z).addScaledVector(d, L * .5), V(top.x, H + .3 - (1 - m) * .9, top.z).addScaledVector(d, L));
        const tg = new T.TubeGeometry(c, 10, .014, 4), n = new T.Mesh(tg, stipe); n.castShadow = true; monde.add(n);
        const F = petit ? 26 : 46; for (let k = 2; k <= F; k++) { const t = k / F, o = c.getPointAt(t), tan = c.getTangentAt(t), cote = V(0, 1, 0).cross(tan).normalize(); for (const s of [-1, 1]) {
          const dir = cote.clone().multiplyScalar(s).addScaledVector(tan, .75).add(V(0, -.38, 0)).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
          l.push({ p: [o.x, o.y, o.z], q, s: [petit ? 1.5 : 1, .72 * Math.sin(Math.min(1, t * 1.02) * 2.7 + .25) + .12, 1], c: ["#2f6b2c", "#3d7d34", "#24582a", "#558f3c"][r() * 4 | 0], a: [0, 0, r() * 6, 0], n: [0, .9, .2] });
        } }
      }
    }
    const m = semer(g, vegetal(std("#ffffff", { side: T.DoubleSide, roughness: .8, envMapIntensity: .35 }), { coupe: { value: -1 }, corps: "transformed.z+=sin(uVent*1.4+aA.z)*.05*vH;", couleur: "diffuseColor.rgb*=mix(.7,1.2,vH);" }), l); m.castShadow = true;
  }

  /* L'arbre mort à abattre : il tombe vers l'avant, puis laisse une souche et des billes de bois */
  const chute = new T.Group(), billes = new T.Group(), corde = new T.Group();
  {
    const ec = std("#8d7a63", { roughness: 1 }), coeur = std("#d9ae74", { roughness: .8 });
    chute.position.set(ARBRE.x, .2, ARBRE.z); monde.add(chute);
    branche([[0, 0, 0], [.12, 1.1, .05], [.42, 2.2, .02], [.6, 3.1, -.1]], .2, .1, ec, chute, 20);
    for (const b of [[[.42, 2.2, .02], [.9, 2.75, .2], [1.5, 3.05, .25], [1.95, 3.5, .1]], [[.3, 1.8, 0], [-.25, 2.35, .2], [-.6, 3.0, .15], [-.62, 3.6, .3]], [[.6, 3.05, -.1], [.75, 3.6, -.2], [.62, 4.2, -.15]], [[.55, 2.8, -.05], [.3, 3.4, -.5], [.35, 3.9, -.85]], [[.5, 2.6, 0], [.75, 3.0, .55], [.7, 3.5, .95]]]) {
      const c = branche(b, .085, .018, ec, chute, 12); for (const t of [.5, .72, .9]) { const o = c.getPointAt(t), k = .45 + r() * .35, a = r() * 6.283; branche([[o.x, o.y, o.z], [o.x + Math.cos(a) * k * .5, o.y + k * .5, o.z + Math.sin(a) * k * .5], [o.x + Math.cos(a) * k, o.y + k * .85, o.z + Math.sin(a) * k]], .024, .006, ec, chute, 6); }
    }
    const souche = new T.Mesh(new T.CylinderGeometry(.2, .25, .22, 14), [ec, coeur, coeur]); souche.position.set(ARBRE.x, .1, ARBRE.z); souche.castShadow = souche.receiveShadow = true; monde.add(souche);
    for (const [x, y, z] of [[0, .15, 0], [0, .15, .31], [0, .15, .62], [.03, .41, .15], [-.02, .41, .47], [0, .67, .31]]) { const b = new T.Mesh(new T.CylinderGeometry(.15, .15, 1.15, 14), [ec, coeur, coeur]); b.rotation.z = Math.PI / 2; b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; billes.add(b); }
    billes.position.set(ARBRE.x - .9, 0, ARBRE.z + .85); monde.add(billes);
    const rouge = std("#e0242b", { emissive: "#d8232a", emissiveIntensity: .4, roughness: .5 }), a = new T.Vector3(ARBRE.x + .3, 2.0, ARBRE.z + .05), b = new T.Vector3(ARBRE.x - 1.1, .12, ARBRE.z + 4.0);
    const f = new T.Mesh(new T.CylinderGeometry(.018, .018, a.distanceTo(b), 6), rouge); f.position.copy(a).add(b).multiplyScalar(.5); f.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); corde.add(f);
    const n = new T.Mesh(new T.TorusGeometry(.17, .03, 8, 20), rouge); n.position.copy(a); n.rotation.x = Math.PI / 2; corde.add(n); boite(.05, .4, .05, std("#d9c39a"), b.x, .15, b.z, corde); monde.add(corde);
  }
  const placerArbre = k => {
    const t = Math.min(1, k / .58), s = Math.max(0, (k - .62) / .38), e = t * t * (1 + .0 * t);
    chute.rotation.x = 1.5 * e; chute.scale.setScalar(Math.max(.0001, 1 - s * s)); chute.visible = s < 1;
    billes.scale.setScalar(Math.max(.0001, 1 - Math.pow(1 - s, 3))); billes.visible = s > 0; corde.visible = k < .02;
  };

  /* Tout ce qui ne bouge pas est fusionné par matière : quelques dessins au lieu de centaines */
  {
    scene.updateMatrixWorld(true); const lots = new Map(), mobile = o => { for (; o; o = o.parent) if (o === chute || o === billes || o === corde) return true; return false; };
    monde.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || mobile(o)) return;
      const cle = o.material.uuid + o.castShadow + o.receiveShadow; if (!lots.has(cle)) lots.set(cle, []); lots.get(cle).push(o);
    });
    for (const lot of lots.values()) {
      if (lot.length < 2) continue;
      const g = lot.map(o => { const k = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return k.applyMatrix4(o.matrixWorld); }), total = g.reduce((n, k) => n + k.attributes.position.count, 0), tout = new T.BufferGeometry();
      for (const [nom, t] of [["position", 3], ["normal", 3], ["uv", 2]]) { const a = new Float32Array(total * t); let i = 0; for (const k of g) { if (k.attributes[nom]) a.set(k.attributes[nom].array, i); i += k.attributes.position.count * t; } tout.setAttribute(nom, new T.BufferAttribute(a, t)); }
      const m = new T.Mesh(tout, lot[0].material); m.castShadow = lot[0].castShadow; m.receiveShadow = lot[0].receiveShadow; scene.add(m); for (const o of lot) { o.removeFromParent(); o.geometry.dispose(); }
    }
  }
  rendu.shadowMap.autoUpdate = false; rendu.shadowMap.needsUpdate = true;

  /* Du soleil bas à la nuit tombée */
  const doux = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const T0 = new T.Color("#ffdca6"), T1 = new T.Color("#ff8b48"), T2 = new T.Color("#7f9fd6"), C0 = new T.Color("#9fd0c0"), C1 = new T.Color("#5f86c4");
  let soirVu = -1;
  const placerSoir = k => {
    if (Math.abs(k - soirVu) < .0004) return; soirVu = k;
    const bas = doux(0, .6, k), nuit = doux(.45, 1, k), feu = doux(.4, .92, k);
    soleil.color.copy(T0).lerp(T1, bas).lerp(T2, nuit); soleil.intensity = 3.7 - .9 * bas - 1.5 * nuit;
    soleil.position.set(-8.5 - 2.2 * bas, 8.2 - 4.6 * bas + 1.6 * nuit, 6.5 - .4 * bas);
    contre.color.copy(C0).lerp(C1, nuit); contre.intensity = .9 + .7 * nuit; ombre.opacity = .42 - .14 * nuit;
    for (const [m, e] of matieres) m.envMapIntensity = e * (1 - .6 * nuit);
    lampe.intensity = 6 * feu; vitres.emissiveIntensity = .85 * feu; globes.emissiveIntensity = 3 * feu; for (const h of halos) h.opacity = .8 * feu;
  };

  /* Le film : à chaque moment du défilement, un cadrage. [p, angle, hauteur, distance, x, y, z visés] */
  const PLANS = [
    [0, -.5, .33, 1, 0, .9, 0], [.09, -.74, .23, .68, -2.3, .7, 1.1], [.29, -.28, .21, .66, 1.5, .7, 1.4],
    [.37, -.52, .27, .56, -2.8, .95, 2.4], [.55, .16, .25, .57, 2.6, .95, 2.4], [.64, -.66, .27, .66, -2.9, 1.5, -1.4],
    [.81, -.52, .3, .72, -2.6, 1, -1.2], [.9, -.02, .27, .84, .4, .8, 0], [1, -.34, .24, .7, .7, .85, .4]
  ];
  const plan = p => {
    let i = 0; while (i < PLANS.length - 2 && p > PLANS[i + 1][0]) i++;
    const a = PLANS[i], b = PLANS[i + 1], k = doux(a[0], b[0], p); return a.map((v, j) => v + (b[j] - v) * k);
  };
  const MOMENTS = { herbe: [.09, .29], haies: [.38, .55], arbre: [.64, .8], soir: [.86, .985] };

  /* États et animation */
  const etat = { herbe: 0, haies: 0, arbre: 0, soir: 0 }, cible = { ...etat }, main = {}, duree = { herbe: 2.3, haies: 1.9, arbre: 1.9, soir: 2 };
  let ombreVue = "";
  const appliquer = () => {
    const o = [etat.haies, etat.arbre, etat.soir].map(v => v.toFixed(2)).join(); if (o !== ombreVue) { ombreVue = o; rendu.shadowMap.needsUpdate = true; } // ombres recalculées seulement si la scène change
    U.herbe.value = -.02 + etat.herbe * 1.1; U.haies.value = -.02 + etat.haies * 1.1; placerArbre(etat.arbre); placerSoir(etat.soir); };
  let angle = -.5, vise = -.5, vu = false, der = 0, boucle = 0, sale = true, touche = 0, p = 0, pVise = 0, tour = 0, tourVise = 0;
  const cadrer = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    densite(); rendu.setSize(w, h, false); camera.aspect = w / h; sale = true;
    if (film) { const etroit = w < 761; camera.setViewOffset(w, h, etroit ? 0 : -w * .085, etroit ? -h * .03 : 0, w, h); }
  };
  const viser = () => {
    const a = camera.aspect; let d, A, haut, x = 0, y = 1, z = 0;
    if (film) {
      const c = plan(p), etroit = a < .8; A = c[1] + tour + Math.sin(U.vent.value * .3) * .025; haut = c[2]; x = c[4]; y = c[5]; z = c[6];
      const large = Math.max(15 / (.4617 * a * (etroit ? 1 : .76)), 8.8 / (.4617 * (etroit ? .5 : .62)));
      d = large * (etroit ? 1 - (1 - c[3]) * 1.32 : c[3]);
    } else { d = a > 1.6 ? 23.5 : a > 1 ? 23.5 * Math.pow(1.6 / a, .72) : 33 / Math.pow(a, .8); A = angle; haut = .33; }
    camera.position.set(x + Math.sin(A) * Math.cos(haut) * d, y - .4 + Math.sin(haut) * d, z + Math.cos(A) * Math.cos(haut) * d); camera.lookAt(x, y, z); camera.updateProjectionMatrix();
  };
  /* Appareil lent : on baisse la finesse par paliers. On compare au rythme propre de l'écran, mesuré avant
     de dessiner, pour ne pas pénaliser un téléphone bridé à 30 images par seconde en économie d'énergie. */
  let somme = 0, nb = 0, niveau = 0, rythme = 0, essais = 0;
  const alleger = ms => {
    if (niveau > 2 || (somme += ms, ++nb < 40)) return;
    if (somme / nb > Math.max(24, rythme * 1.4)) { if (niveau === 1) semis.forEach((m, i) => { if (i < 2) m.count = m.count * (i ? .75 : .6) | 0; }); else finesse = niveau ? .85 : 1.15; niveau++; cadrer(); }
    somme = nb = 0;
  };
  const image = t => {
    if (boucle) cancelAnimationFrame(boucle); // une seule boucle à la fois
    boucle = 0; const reel = t - der, dt = Math.min(.1, reel / 1000 || .016); der = t; let bouge = sale;
    if (vu && anime && essais < 12) { if (essais++) rythme += reel / 11; boucle = requestAnimationFrame(image); return; }
    if (reel > 0 && reel < 400) alleger(reel);
    if (film) {
      if (Math.abs(pVise - p) > .00005) { const v = (pVise - p) * Math.min(1, dt * 5.5); tourVise *= Math.max(0, 1 - Math.abs(v) * 9); p += v; bouge = true; }
      for (const k in MOMENTS) {
        const v = Math.min(1, Math.max(0, (p - MOMENTS[k][0]) / (MOMENTS[k][1] - MOMENTS[k][0])));
        if (main[k] === v) delete main[k]; cible[k] = main[k] ?? v; // le bouton garde la main jusqu'à ce que le film le rejoigne
      }
      tour += (tourVise - tour) * Math.min(1, dt * 6);
    }
    for (const k in etat) if (etat[k] !== cible[k]) { const s = dt / duree[k] * (film && !(k in main) ? 2.6 : 1), e = cible[k] - etat[k]; etat[k] = Math.abs(e) <= s ? cible[k] : etat[k] + Math.sign(e) * s; bouge = true; }
    if (anime) { U.vent.value += dt; if (!touche && !film) vise = -.5 + Math.sin(U.vent.value * .16) * .24; bouge = true; }
    if (Math.abs(vise - angle) > .0005) { angle += (vise - angle) * Math.min(1, dt * 5); bouge = true; }
    if (bouge) { appliquer(); viser(); rendu.render(scene, camera); surImage(etat, p); sale = false; }
    if (vu) boucle = requestAnimationFrame(image);
  };
  const relancer = () => { if (vu && !boucle) { der = performance.now(); boucle = requestAnimationFrame(image); } };
  new IntersectionObserver(e => { vu = e[e.length - 1].isIntersecting; relancer(); }, { rootMargin: "80px" }).observe(canvas);
  new ResizeObserver(() => { cadrer(); image(performance.now()); relancer(); }).observe(canvas);
  const borner = (v, a, b) => Math.max(a, Math.min(b, v));
  let x0 = 0, v0 = 0;
  canvas.addEventListener("pointerdown", e => { touche = 1; x0 = e.clientX; v0 = film ? tourVise : vise; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!e.buttons || !touche) return; const v = v0 - (e.clientX - x0) * .006; if (film) tourVise = borner(v, -.8, .8); else vise = borner(v, -1.25, .75); });
  cadrer(); appliquer(); viser(); rendu.render(scene, camera);
  return {
    regler: (k, v, vite) => { cible[k] = v ? 1 : 0; if (film) main[k] = cible[k]; if (vite || !anime) etat[k] = cible[k]; sale = true; relancer(); },
    tourner: d => { touche = 1; if (film) tourVise = borner(tourVise + d, -.8, .8); else { vise = borner(vise + d, -1.25, .75); if (!anime) angle = vise; } sale = true; relancer(); },
    film: (v, vite) => { pVise = borner(v, 0, 1); if (vite) p = pVise; sale = true; relancer(); },
    infos: () => ({ dessins: rendu.info.render.calls, triangles: rendu.info.render.triangles }),
    rendre: () => { sale = true; image(performance.now()); }
  };
}
