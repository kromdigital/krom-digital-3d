// ESCENA: "Náufrago" — KD tirado en la orilla, las olas lo alcanzan. Montaje suave con textos.
// Instalar: js/scenes/playa.js y en index.html: <script src="js/scenes/playa.js"></script>
(function () {
  const PI = Math.PI, DUR = 43.2, BEAT = 0.6, CORTE = BEAT * 4;
  const lim = v => Math.max(0, Math.min(1, v)), suave = v => { const k = lim(v); return k * k * (3 - 2 * k); };
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.9, ...extra});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const caja = (p, w, h, d, m, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  let ST = null;

  // ---------- Olas ----------
  const ola = t => { const u = ((t + 0.6) % 4.8) / 4.8; return u < 0.4 ? suave(u / 0.4) : 1 - suave((u - 0.4) / 0.6); };   // sube rápido, baja lento
  const frente = (x, t) => 10 - 14 * ola(t) + Math.sin(x * 0.28 + t * 1.3) * 0.7 + Math.sin(x * 0.9 - t) * 0.25 - Math.abs(Math.sin(x * 0.75 + Math.sin(t * 0.6))) * 0.6;   // lóbulos de la orilla         // borde del agua
  const hondo = (z, t) => Math.max(0, Math.min(0.62, (z - frente(0, t)) * 0.085));                                        // agua sobre ese punto

  // [segundo, x, z]: se acerca, se detiene, sube al pecho, descansa, baja y se va
  const PASEO = [[0, 7, 3], [5.5, 4.2, 0.8], [8, 4.2, 0.8], [13, 2.4, 0.2], [14.5, 2.4, 0.2], [20, 0.15, 0.25], [27, 0.15, 0.25], [31, -2.2, 1], [33, -2.2, 1], [37.5, -4.6, -0.8], [43.2, -7.5, -3]];
  function cangrejoEn(t) {
    let i = 0; while (i < PASEO.length - 2 && t >= PASEO[i + 1][0]) i++;
    const a = PASEO[i], b = PASEO[i + 1], u = lim((t - a[0]) / (b[0] - a[0])), k = suave(u), dx = b[1] - a[1], dz = b[2] - a[2];
    return {x: a[1] + dx * k, z: a[2] + dz * k, dx, dz, andando: Math.hypot(dx, dz) > 0.01 ? Math.sin(u * PI) : 0};
  }

  // ---------- Pose de náufrago ----------
  KD.gestures.naufrago = (r, t, w) => {
    if (!r.legs) return;
    const enEscena = ST && ST.S.current === KD.scenes.playa;
    if (enEscena) w = 1;
    const agua = enEscena ? hondo(0.5, t) : 0, m = Math.sin(t * 2.6) * agua, saluda = suave((t - 38) / 0.8);
    r.to(r.armL.sh, 'z', -1.9 - m * 0.5, w); r.to(r.armL.el, 'x', -0.3, w);
    r.to(r.armR.sh, 'z', 1.3 + m * 0.4 - saluda * 1.1, w); r.to(r.armR.sh, 'x', -1.5 * saluda, w); r.to(r.armR.el, 'x', -0.6 + Math.sin(t * 9) * 0.3 * saluda, w);
    r.to(r.legs.L.hip, 'z', -0.22 - m * 0.2, w); r.to(r.legs.R.hip, 'z', 0.3 + m * 0.2, w);
    r.to(r.legs.R.hip, 'x', -0.35, w); r.to(r.legs.R.knee, 'x', 0.7 + m * 0.3, w); r.to(r.legs.L.knee, 'x', 0.08, w);
    r.to(r.head, 'z', 0.25 + m * 0.3 - 0.25 * saluda, w); r.to(r.head, 'x', 0.45 * saluda + Math.sin(t * 1.6) * 0.04, w);
    r.to(r.tie, 'z', 0.4 + Math.sin(t * 3) * agua, w);
    if (!enEscena) return;
    r.to(r.root, 'x', -PI / 2, 1); r.to(r.root, 'z', Math.sin(t * 1.9) * 0.05 * agua, 1);
    Object.assign(r.base, {x: Math.sin(t * 1.4) * agua * 0.4, y: 0.42 + agua * 0.35 + Math.sin(t * 1.6) * 0.025, z: 2.4, yaw: 0, scale: 1});
    r.bob = 0; r.snap();
  };

  // ---------- Playa ----------
  function playa(mundo) {
    const arena = lienzo(256, 256, g => { g.fillStyle = '#e8c790'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 7000; i++) { g.fillStyle = azar(i) > 0.5 ? 'rgba(150,100,50,0.3)' : 'rgba(255,240,200,0.5)'; g.fillRect(azar(i + 1) * 256, azar(i + 2) * 256, 1.4, 1.4); } });
    arena.wrapS = arena.wrapT = THREE.RepeatWrapping; arena.repeat.set(24, 24);
    const piso = put(mundo, new THREE.PlaneGeometry(240, 240), mat(0xffffff, {map: arena}), 0, 0, 0); piso.rotation.x = -PI / 2; piso.receiveShadow = true;
    const cielo = lienzo(16, 512, g => { const f = g.createLinearGradient(0, 0, 0, 512); [[0, '#23306b'], [0.3, '#8a5a9e'], [0.43, '#ff8a70'], [0.5, '#ffd58a'], [1, '#ffd58a']].forEach(([p, c]) => f.addColorStop(p, c)); g.fillStyle = f; g.fillRect(0, 0, 16, 512); });
    put(mundo, new THREE.SphereGeometry(400, 32, 24), new THREE.MeshBasicMaterial({map: cielo, side: THREE.BackSide, fog: false}));
    put(mundo, new THREE.CircleGeometry(26, 64), new THREE.MeshBasicMaterial({color: 0xfff0b8, fog: false}), 30, 20, 330).rotation.y = PI;   // sol
    ST.nubes = [];
    for (let i = 0; i < 14; i++) { const n = new THREE.Group(); n.position.set((azar(i) - 0.5) * 500, 45 + azar(i + 1) * 60, (i % 2 ? 1 : -1) * 260); mundo.add(n); ST.nubes.push(n);
      for (let k = 0; k < 4; k++) { const b = put(n, new THREE.SphereGeometry(9 - k, 16, 10), new THREE.MeshBasicMaterial({color: 0xffc2b0, transparent: true, opacity: 0.5, fog: false}), k * 9 - 14, (k % 2) * 3, 0); b.scale.y = 0.45; } }
    const tronco = mat(0x7a5230), hoja = mat(0x2f8f4e, {side: THREE.DoubleSide});
    ST.palmas = [[-13, -9, 1], [15, -14, 1.2], [-20, -20, 1.4], [9, -22, 0.9], [-7, -24, 1.1], ...Array.from({length: 24}, (_, i) => i < 16 ? [-56 + i * 7.5 + azar(i) * 4, -28 - azar(i + 1) * 24, 0.9 + azar(i + 2) * 0.8] : [(i % 2 ? 1 : -1) * (25 + azar(i) * 22), -18 + azar(i + 3) * 20, 1 + azar(i + 4) * 0.5])].map(([x, z, e]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); mundo.add(g);
      put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.5, 4, 0), V(1.6, 8, 0)]), 24, 0.45, 10), tronco);
      const copa = new THREE.Group(); copa.position.set(1.6, 8, 0); g.add(copa);
      for (let i = 0; i < 8; i++) { const a = new THREE.Group(); a.rotation.y = i * PI / 4; copa.add(a); const h = put(a, new THREE.SphereGeometry(1, 16, 8), hoja, 2.4, -0.3, 0); h.scale.set(2.8, 0.08, 0.7); h.rotation.z = -0.35; }
      [-0.35, 0.35].forEach(q => put(copa, new THREE.SphereGeometry(0.42, 16, 12), tronco, q, -0.45, 0.2));
      return copa;
    });
    for (let i = 0; i < 22; i++) put(mundo, new THREE.DodecahedronGeometry(0.3 + azar(i) * 1.6, 0), mat(0x6a5f66, {flatShading: true}), (i % 2 ? 1 : -1) * (9 + azar(i + 1) * 22), 0.2, -8 + azar(i + 2) * 22);
    const madera = mat(0x8a5c34);
    for (let i = 0; i < 12; i++) caja(mundo, 0.45, 0.18, 1.5 + azar(i) * 2, madera, (i % 2 ? 1 : -1) * (3.8 + azar(i + 3) * 6), 0.12, -5 + azar(i + 4) * 8).rotation.y = azar(i + 5) * 6;   // tablas
    for (let i = 0; i < 40; i++) { const c = put(mundo, new THREE.SphereGeometry(0.1 + azar(i) * 0.12, 10, 6), mat([0xffe6d5, 0xff9a8a, 0xf2f2f2][i % 3]), (azar(i + 1) - 0.5) * 22, 0.04, -7 + azar(i + 2) * 14); c.scale.y = 0.35; }
    ST.botella = new THREE.Group(); mundo.add(ST.botella);
    put(ST.botella, new THREE.CylinderGeometry(0.32, 0.32, 1.1, 20), mat(0x6fe0c0, {transparent: true, opacity: 0.55, roughness: 0.1})); put(ST.botella, new THREE.CylinderGeometry(0.12, 0.14, 0.4, 12), mat(0x6fe0c0), 0, 0.72, 0); caja(ST.botella, 0.3, 0.7, 0.05, mat(0xfff3cf), 0, 0, 0);
    ST.cangrejo = new THREE.Group(); mundo.add(ST.cangrejo); const rojo = mat(0xe0452f);
    put(ST.cangrejo, new THREE.SphereGeometry(0.42, 20, 12), rojo).scale.y = 0.5;
    ST.patas = [];
    [-1, 1].forEach(q => { for (let i = 0; i < 3; i++) { const p = caja(ST.cangrejo, 0.45, 0.08, 0.08, rojo, q * 0.55, -0.05, -0.25 + i * 0.25); ST.patas.push(p); }
      put(ST.cangrejo, new THREE.SphereGeometry(0.18, 12, 8), rojo, q * 0.5, 0.12, 0.45); put(ST.cangrejo, new THREE.SphereGeometry(0.07, 8, 6), mat(0x111111), q * 0.14, 0.3, 0.3); });
    ST.gaviotas = [0, 1, 2, 3, 4].map(() => { const g = new THREE.Group(); mundo.add(g); const blanco = new THREE.MeshBasicMaterial({color: 0xffffff});
      g.alas = [-1, 1].map(q => { const a = new THREE.Group(); g.add(a); caja(a, 1.3, 0.06, 0.35, blanco, q * 0.65, 0, 0); return a; }); return g; });
  }

  function flora(mundo) {
    const d = new THREE.Object3D();
    const sembrar = (geo, color, n, colocar) => { const m = new THREE.InstancedMesh(geo, mat(color, {side: THREE.DoubleSide, flatShading: true}), n);
      for (let i = 0; i < n; i++) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); colocar(i); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      m.frustumCulled = false; mundo.add(m); return m; };
    const fondo = i => [(azar(i) - 0.5) * 130, -23 - azar(i + 1) * 36];
    [0x1f6b3a, 0x2f8f4e, 0x4fa84a].forEach((c, k) => sembrar(new THREE.IcosahedronGeometry(1, 1), c, 90, i => { const [x, z] = fondo(i + k * 200), e = 0.8 + azar(i + k) * 2.2; d.position.set(x, e * 0.5, z); d.scale.set(e * 1.3, e * 0.8, e); d.rotation.y = i; }));   // arbustos
    const hoja = new THREE.SphereGeometry(1, 10, 6); hoja.translate(0, 1, 0);
    sembrar(hoja, 0x3d9e48, 280, i => { const p = Math.floor(i / 7), [x, z] = fondo(p + 900), e = 1 + azar(p) * 1.4; d.position.set(x, 0.3, z + 3); d.rotation.set(0.35 + azar(i) * 0.7, (i % 7) * 0.9, 0, 'YXZ'); d.scale.set(0.35 * e, 1.6 * e, 0.06); });   // plantas de hoja grande
    [0xff4f7b, 0xffc83a, 0xffffff].forEach((c, k) => sembrar(new THREE.DodecahedronGeometry(0.3, 0), c, 45, i => { const [x, z] = fondo(i + 1500 + k * 77); d.position.set(x, 0.6 + azar(i + k) * 2.2, z + 6); }));   // flores
    const brizna = new THREE.ConeGeometry(0.07, 1, 4); brizna.translate(0, 0.5, 0);
    ST.pasto = sembrar(brizna, 0x86a83c, 700, i => { const m = Math.floor(i / 7), lado = m % 2 ? 1 : -1;
      const x = m < 60 ? (azar(m) - 0.5) * 60 : lado * (11 + azar(m) * 14), z = m < 60 ? -13 - azar(m + 1) * 9 : -12 + azar(m + 1) * 12;
      d.position.set(x + (azar(i) - 0.5) * 0.6, 0, z + (azar(i + 2) - 0.5) * 0.6); d.rotation.set((azar(i + 3) - 0.5) * 0.9, 0, (azar(i + 4) - 0.5) * 0.9); d.scale.y = 0.6 + azar(i + 5); });
    for (let i = 0; i < 8; i++) { const e = new THREE.Group(); e.position.set((azar(i + 60) - 0.5) * 18, 0.07, -5 + azar(i + 61) * 11); if (Math.abs(e.position.x) < 2.5) e.position.x += 4; e.rotation.y = azar(i) * 6; mundo.add(e);   // estrellas de mar
      for (let k = 0; k < 5; k++) { const a = k * PI * 0.4, b = put(e, new THREE.ConeGeometry(0.11, 0.5, 8), mat(i % 2 ? 0xff7a45 : 0xe85a7a), Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25); b.rotation.set(PI / 2, a, 0, 'YXZ'); b.scale.z = 0.5; } }
  }

  // ---------- Selva: frondas, árboles altos, helechos, lianas, cascada y animales ----------
  function selva(mundo) {
    const viento = {value: 0}; ST.viento = viento;
    const hojaMat = color => { const m = mat(color, {side: THREE.DoubleSide, roughness: 0.75});
      m.onBeforeCompile = sh => { sh.uniforms.tv = viento; sh.vertexShader = 'uniform float tv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(tv * 1.6 + instanceMatrix[3].x + instanceMatrix[3].z + position.y * 0.8) * 0.06 * position.y;'); };
      return m; };
    const fronda = new THREE.PlaneGeometry(1, 4, 8, 28), P = fronda.attributes.position;       // hoja larga, dentada y arqueada
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) + 2, k = y / 4, fila = Math.round(k * 28);
      const ancho = Math.sin(Math.min(0.97, k * 0.9 + 0.08) * PI) * (fila % 2 ? 1.25 : 0.55);
      P.setXYZ(i, x * ancho, y, -k * k * 2.1 - Math.abs(x) * ancho * 0.5); }
    fronda.computeVertexNormals();
    const d = new THREE.Object3D();
    const sembrar = (geo, m, n, colocar) => { const im = new THREE.InstancedMesh(geo, m, n);
      for (let i = 0; i < n; i++) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0, 'YXZ'); d.scale.set(1, 1, 1); colocar(i); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
      im.frustumCulled = false; mundo.add(im); return im; };
    const arbol = i => [(azar(i + 11) - 0.5) * 150, -34 - azar(i + 12) * 40, 9 + azar(i + 13) * 10];   // x, z, altura
    const tronco = new THREE.CylinderGeometry(0.35, 0.7, 1, 10); tronco.translate(0, 0.5, 0);
    sembrar(tronco, mat(0x5a3b24), 46, i => { const [x, z, h] = arbol(i); d.position.set(x, 0, z); d.scale.set(1, h, 1); });
    [0x1d5c31, 0x2c7a3c].forEach((c, k) => sembrar(fronda, hojaMat(c), 46 * 9, i => { const [x, z, h] = arbol(Math.floor(i / 9)), a = (i % 9) * 0.7 + k * 0.35;
      d.position.set(x, h - k * 0.8, z); d.rotation.set(0.75 + azar(i + k) * 0.7, a, 0, 'YXZ'); d.scale.setScalar(1.3 + azar(i) * 0.7); }));   // copas
    [0x3f9d45, 0x2f8040, 0x6db443].forEach((c, k) => sembrar(fronda, hojaMat(c), 240, i => { const p = Math.floor(i / 8) + k * 60, lado = p % 2 ? 1 : -1;
      const x = p % 3 ? (azar(p + 21) - 0.5) * 90 : lado * (13 + azar(p + 22) * 22), z = p % 3 ? -18 - azar(p + 23) * 22 : -16 + azar(p + 23) * 16;
      d.position.set(x, 0, z); d.rotation.set(0.25 + azar(i) * 0.85, (i % 8) * 0.8 + p, 0, 'YXZ'); d.scale.setScalar(0.45 + azar(p) * 0.55); }));   // helechos y plataneras
    [[-7.5, -16], [8, -17]].forEach(([x, z]) => sembrar(fronda, hojaMat(0x2f8040), 9, i => { d.position.set(x, 0, z); d.rotation.set(0.4 + azar(i + x) * 0.6, i * 0.7, 0, 'YXZ'); d.scale.setScalar(0.8 + azar(i) * 0.3); }));   // primer plano
    for (let i = 0; i < 26; i++) { const [x, z, h] = arbol(i), largo = 3 + azar(i + 30) * 5;    // lianas
      put(mundo, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, h, z + 1), V(x + 1.5, h - largo * 0.6, z + 2), V(x + 0.5, h - largo, z + 2.4)]), 16, 0.06, 6), mat(0x35652c)); }
    for (let i = 0; i < 18; i++) { const m = put(mundo, new THREE.SphereGeometry(1, 24, 16), mat(i % 2 ? 0x174a2c : 0x1f5a33), -112 + i * 13, -2, -84 - azar(i) * 18);   // colinas
      m.scale.set(16 + azar(i + 1) * 10, 12 + azar(i + 2) * 16, 10); }
    const lejos = i => [(azar(i + 401) - 0.5) * 230, -58 - azar(i + 402) * 26, 11 + azar(i + 403) * 13];
    sembrar(tronco, mat(0x4a301d), 110, i => { const [x, z, h] = lejos(i); d.position.set(x, 0, z); d.scale.set(1, h, 1); });
    [0x174a2b, 0x246b36, 0x358a41].forEach((c, k) => sembrar(fronda, hojaMat(c), 110 * 5, i => { const n = Math.floor(i / 5), [x, z, h] = lejos(n);
      d.position.set(x, h - k * 1.1, z); d.rotation.set(0.8 + azar(i + k * 7) * 0.7, (i % 5) * 1.26 + k * 0.42, 0, 'YXZ'); d.scale.setScalar(1.6 + azar(n) * 0.9); }));
    [0x123f24, 0x1d5a30, 0x2b6e38].forEach((c, k) => sembrar(new THREE.IcosahedronGeometry(1, 1), mat(c, {flatShading: true}), 230, i => { const n = i + k * 230, e = 1.6 + azar(n + 501) * 3.4;
      d.position.set((azar(n + 502) - 0.5) * 240, e * 0.45, -42 - azar(n + 503) * 48); if (Math.abs(d.position.x) < 8 && d.position.z > -58) d.position.x += d.position.x < 0 ? -9 : 9;   // deja libre la cascada
      d.scale.set(e * 1.2, e * 0.85, e); d.rotation.y = n; }));

    // cascada entre rocas con su poza
    for (let i = 0; i < 22; i++) { const q = i % 2 ? 1 : -1; put(mundo, new THREE.DodecahedronGeometry(1.6 + azar(i) * 2.2, 1), mat(0x55565c, {flatShading: true}), q * (3.4 + azar(i + 1) * 3), Math.floor(i / 2) * 1.25, -52 - azar(i + 2) * 3); }
    const chorro = lienzo(64, 256, g => { g.fillStyle = 'rgba(150,230,235,0.75)'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 230; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + azar(i) * 0.6) + ')'; g.fillRect(azar(i + 1) * 64, azar(i + 2) * 256, 1 + azar(i + 3) * 2.5, 14 + azar(i + 4) * 40); } });
    chorro.wrapS = chorro.wrapT = THREE.RepeatWrapping; ST.chorro = chorro;
    put(mundo, new THREE.PlaneGeometry(5, 14), new THREE.MeshBasicMaterial({map: chorro, transparent: true}), 0, 7, -52.5);
    put(mundo, new THREE.CircleGeometry(6, 40), mat(0x2fb8c0, {roughness: 0.08, metalness: 0.5}), 0, 0.03, -48).rotation.x = -PI / 2;
    ST.vapor = Array.from({length: 10}, () => put(mundo, new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false}), 0, 0, -51));
    const volador = (ala, color, tam) => { const g = new THREE.Group(); mundo.add(g); const m = new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide});
      g.alas = [-1, 1].map(q => { const a = new THREE.Group(); g.add(a); put(a, new THREE.CircleGeometry(ala, 8), m, q * ala, 0, 0).rotation.x = -PI / 2; return a; });
      put(g, new THREE.SphereGeometry(tam, 8, 6), m).scale.z = 2.5; return g; };
    ST.loros = [0xe8342e, 0x1f8fe0, 0xffc21f, 0x2fb45a, 0xe8342e, 0x1f8fe0].map(c => volador(0.5, c, 0.2));
    ST.mariposas = Array.from({length: 14}, (_, i) => volador(0.16, [0xffa62b, 0x5ad0ff, 0xff6fb0, 0xfff07a][i % 4], 0.04));
  }
  function moverSelva(t) {
    ST.viento.value = t; ST.chorro.offset.y = t * 1.3;
    ST.vapor.forEach((v, i) => { const e = (t * 0.45 + i / 10) % 1; v.position.set(Math.sin(i * 2.4) * (1 + e * 3), 0.3 + e * 2.5, -50.5 + Math.cos(i) * 1.5); v.scale.setScalar(0.5 + e * 1.8); v.material.opacity = 0.25 * (1 - e); });
    const volar = (g, x, y, z, dx, dz, f) => { g.position.set(x, y, z); g.rotation.y = Math.atan2(dx, dz); g.alas.forEach((a, j) => { a.rotation.z = (j ? 1 : -1) * Math.sin(f) * 0.8; }); };
    ST.loros.forEach((g, i) => { const a = t * (0.28 + i * 0.02) + i * 1.1, r = 16 + i * 3; volar(g, Math.cos(a) * r, 9 + (i % 3) * 2 + Math.sin(t * 2 + i), -38 + Math.sin(a) * 9, -Math.sin(a) * r, Math.cos(a) * 9, t * 11 + i); });
    ST.mariposas.forEach((g, i) => { const a = t * 0.7 + i * 2.1, cx = (i % 2 ? 1 : -1) * (6 + azar(i) * 9), cz = -17 + azar(i + 1) * 10; volar(g, cx + Math.cos(a) * 1.8, 1.4 + azar(i + 2) * 2 + Math.sin(t * 3 + i) * 0.4, cz + Math.sin(a * 1.3) * 1.8, -Math.sin(a), Math.cos(a * 1.3), t * 18 + i); });
  }

  // espuma tipo encaje: borde ondulado y denso al frente, con huecos que se abren hacia atrás
  const texEspuma = () => lienzo(512, 128, g => {
    const borde = x => 7 + 6 * Math.abs(Math.sin(x * PI * 9 / 512)) + 3 * Math.sin(x * PI * 2 * 5 / 512);
    for (let x = 0; x < 512; x += 2) { const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.3, 'rgba(255,255,255,0.85)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x, 20 - borde(x), 2, 128); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 520; i++) { const x = azar(i) * 512, y = 26 + Math.pow(azar(i + 1), 0.8) * 100, r = 2 + azar(i + 2) * (3 + y / 11);
      [-512, 0, 512].forEach(o => { g.fillStyle = 'rgba(0,0,0,0.92)'; g.beginPath(); g.ellipse(x + o, y, r * 1.35, r, azar(i + 3) * 3, 0, PI * 2); g.fill(); }); }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.5 + azar(i) * 0.5) + ')'; g.beginPath(); g.arc(azar(i + 5) * 512, 8 + azar(i + 6) * 30, 0.6 + azar(i + 7) * 2, 0, PI * 2); g.fill(); }
  });
  function detallesAgua(mundo, malla, mEsp) {
    const g = ST.mar.geometry, uv = g.attributes.uv, col = new Float32Array(uv.count * 3), claro = new THREE.Color(0x8ff0d8), medio = new THREE.Color(0x14aec6), hondoC = new THREE.Color(0x0a3f86), c = new THREE.Color();
    for (let i = 0; i < uv.count; i++) { const v = 1 - uv.getY(i); if (v < 0.3) c.copy(claro).lerp(medio, v / 0.3); else c.copy(medio).lerp(hondoC, lim((v - 0.3) / 0.45)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const rizo = lienzo(256, 256, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { x.strokeStyle = azar(i) > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.3)'; x.lineWidth = 2 + azar(i + 1) * 3; x.beginPath(); x.ellipse(azar(i + 2) * 256, azar(i + 3) * 256, 6 + azar(i + 4) * 18, 2 + azar(i + 5) * 4, 0, 0, PI); x.stroke(); } });
    rizo.wrapS = rizo.wrapT = THREE.RepeatWrapping; rizo.repeat.set(24, 30); ST.rizo = rizo;
    Object.assign(ST.mar.material, {vertexColors: true, bumpMap: rizo, bumpScale: 0.12}); ST.mar.material.color.set(0xffffff); ST.mar.material.needsUpdate = true;
    ST.crestas = [0, 1, 2, 3].map(() => malla(8, mEsp()));                                   // olas que vienen rompiendo desde lejos
    const puntos = (n, color, size) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const o = new THREE.Points(geo, new THREE.PointsMaterial({color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); o.frustumCulled = false; mundo.add(o); return o; };
    ST.destellos = puntos(450, 0xfff0c0, 0.28); ST.burbujas = puntos(320, 0xffffff, 0.09);
    ST.peces = [0, 1, 2].map(i => { const p = new THREE.Group(); mundo.add(p); const m = mat([0xffa040, 0xc9d8e8, 0x5ad0ff][i], {metalness: 0.5, roughness: 0.3});
      put(p, new THREE.SphereGeometry(0.4, 16, 10), m).scale.set(0.45, 0.7, 1.5); put(p, new THREE.ConeGeometry(0.3, 0.45, 4), m, 0, 0, -0.75).rotation.x = PI / 2; return p; });
  }

  function agua(mundo) {
    const malla = (filas, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 260, filas), m); o.frustumCulled = false; mundo.add(o); return o; };
    const espuma = texEspuma();
    espuma.wrapS = THREE.RepeatWrapping; espuma.repeat.x = 8; ST.espuma = espuma;
    ST.mojado = malla(1, new THREE.MeshStandardMaterial({color: 0x7a5530, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false}));
    ST.mar = malla(60, new THREE.MeshStandardMaterial({color: 0x17b5c4, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false}));
    const mEsp = () => new THREE.MeshBasicMaterial({map: espuma, transparent: true, side: THREE.DoubleSide, depthWrite: false});
    ST.orillas = [malla(1, mEsp()), malla(1, mEsp()), malla(1, mEsp())];
    detallesAgua(mundo, malla, mEsp);
  }
  function deformar(o, fn) {                               // fn(x, v) → [y, z]; v va de 0 (orilla) a 1
    const P = o.geometry.attributes.position, uv = o.geometry.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = (uv.getX(i) - 0.5) * 140, q = fn(x, 1 - uv.getY(i)); P.setXYZ(i, x, q[0], q[1]); }
    P.needsUpdate = true;
  }
  function moverAgua(t) {
    deformar(ST.mar, (x, v) => { const f = frente(x, t), d = v * v * 160, z = f + d; return [Math.min(0.62, d * 0.085) + 0.015 + Math.sin(z * 0.35 + t * 2.4 + x * 0.1) * 0.35 * lim((d - 9) / 20), z]; });
    [[0, 2.6, 1], [2.8, 2, 0.7], [8, 2.4, 0.55]].forEach(([sep, ancho, op], i) => { const o = ST.orillas[i];
      deformar(o, (x, v) => { const z = frente(x, t - i * 0.25) + sep + v * ancho; return [Math.min(0.62, (sep + v * ancho) * 0.085) + 0.05, z]; }); o.material.opacity = op * (0.6 + 0.4 * ola(t)); });
    deformar(ST.mojado, (x, v) => [0.012, -4.2 + Math.sin(x * 0.28) * 0.8 + v * 16]);
    ST.espuma.offset.x = t * 0.012;
    ST.rizo.offset.set(t * 0.02, t * 0.06);
    ST.crestas.forEach((o, i) => { const e = (t / 7 + i / 4) % 1, z = 62 - 52 * e, alto = Math.sin(e * PI) * 0.9;
      deformar(o, (x, v) => { const zz = z + Math.sin(x * 0.12 + i * 2) * 2.5 + v * 3.2; return [0.66 + Math.sin(lim(v * 1.6) * PI) * alto * (0.75 + 0.25 * Math.sin(x * 0.3 + i)), zz]; });
      o.material.opacity = Math.sin(e * PI) * 0.9; });
    const D = ST.destellos.geometry.attributes.position, n = Math.floor(t * 8);               // reflejos del sol
    for (let i = 0; i < D.count; i++) { const k = i + (azar(i) > 0.5 ? n : n >> 1) * 0.37, z = 9 + azar(k) * 90; D.setXYZ(i, z * 0.09 + (azar(k + 1) - 0.5) * (5 + z * 0.25), 0.7, z); }
    D.needsUpdate = true;
    const B = ST.burbujas.geometry.attributes.position;                                       // burbujas en la orilla
    for (let i = 0; i < B.count; i++) { const x = (azar(i) - 0.5) * 30, q = azar(i + 1) * 2.2, z = frente(x, t - q * 0.12) + q; B.setXYZ(i, x, Math.min(0.62, q * 0.085) + 0.08 + Math.abs(Math.sin(t * 4 + i)) * 0.05, z); }
    B.needsUpdate = true;
    ST.peces.forEach((p, i) => { const e = ((t + i * 2.3) % 5.2) / 1.4; p.visible = e < 1; p.position.set(-8 + i * 7 + e * 3, 0.4 + Math.sin(e * PI) * 2.6, 17 + i * 5); p.rotation.set(-Math.cos(e * PI) * 1.1, PI / 2, 0, 'YXZ'); });
  }

  // ---------- Capas de "edit": textos, viñeta y destellos ----------
  function capa(S, w, h, map, orden) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, h / w), new THREE.MeshBasicMaterial({map, transparent: true, depthTest: false, depthWrite: false, fog: false}));
    m.renderOrder = orden; m.frustumCulled = false; S.props.add(m); return m;
  }
  const rotulo = str => lienzo(600, 220, g => {
    g.font = '900 44px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const lineas = ['']; str.split(' ').forEach(p => { const i = lineas.length - 1, x = (lineas[i] + ' ' + p).trim(); if (g.measureText(x).width > 560 && lineas[i]) lineas.push(p); else lineas[i] = x; });
    lineas.slice(0, 4).forEach((l, i) => { const y = 110 + (i - (Math.min(lineas.length, 4) - 1) / 2) * 52; g.lineWidth = 11; g.strokeStyle = '#000'; g.strokeText(l, 300, y, 580); g.fillStyle = i % 2 ? '#ffe14a' : '#fff'; g.fillText(l, 300, y, 580); });
  });
  const CAMPOS = [{id: 'c1', label: 'Texto 1', value: 'Tu negocio sin página web'}, {id: 'c2', label: 'Texto 2', value: 'Esperando clientes que no llegan...'},
    {id: 'c3', label: 'Texto final', value: 'KROM DIGITAL te rescata. Cotiza hoy'}];

  // ---------- Sonido: olas y ritmo ----------
  let AC = null, MAR = null;
  // la salida del mezclador de audio.js es la que se graba en el video; sin ella, solo bocinas
  const mezclador = () => KD.audio && KD.audio.salida ? KD.audio.salida() : null;
  const salida = c => { const m = mezclador(); return m && m.ctx === c ? m.bus : c.destination; };
  const audio = () => { const m = mezclador(); const c = (m && m.ctx) || AC || (AC = new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume(); return c; };
  function tono(c, tipo, f0, f1, dur, vol) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(salida(c)); o.start(t); o.stop(t + dur); }
  function sonido(t, previo) {
    const c = audio(), ahora = c.currentTime;
    if (!MAR || MAR.c !== c) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = b; n.loop = true; f.type = 'lowpass'; g.gain.value = 0; n.connect(f).connect(g).connect(salida(c)); n.start(); MAR = {c, f, g: g.gain}; }
    MAR.f.frequency.setTargetAtTime(400 + 2200 * ola(t), ahora, 0.1);
    MAR.g.cancelScheduledValues(ahora); MAR.g.setTargetAtTime(0.04 + 0.2 * ola(t), ahora, 0.1); MAR.g.setTargetAtTime(0, ahora + 0.25, 0.08);
    const paso = x => Math.floor(x / (BEAT / 2)), n = paso(t);
    if (n === paso(previo)) return;
    if (n % 4 === 0) tono(c, 'sine', 120, 42, 0.25, 0.5);
    if (n % 2 === 1) tono(c, 'square', 7000, 5000, 0.03, 0.03);
    const notas = [392, 494, 587, 494, 440, 554, 659, 554];
    if (n % 4 !== 3) tono(c, 'triangle', notas[(Math.floor(n / 8) % 2) * 4 + n % 4], notas[(Math.floor(n / 8) % 2) * 4 + n % 4], 0.35, 0.12);
  }

  // ---------- Cámaras ----------  (u = 0 a 1 dentro del corte)
  const TOMAS = [
    {n: 'Desde arriba', f: (u, c) => { c.fov = 50; c.up.set(Math.sin(u * 0.4 - 0.2), 0, -1); c.position.set(0, 20 - u * 6, 0.6); c.lookAt(0, 0, 0.4); }},
    {n: 'A ras del agua', f: (u, c) => { c.fov = 52; c.position.set(-3 + u * 2, 1.5, 11 - u * 2); c.lookAt(0, 0.6, 0); }},
    {n: 'Rostro', f: (u, c) => { c.fov = 42; c.position.set(2.8 - u, 4.6, -4.6 + u); c.lookAt(0, 0.4, -1.4); }},
    {n: 'De lado', f: (u, c) => { c.fov = 48; c.position.set(12, 2.6 + u, 4 - u * 7); c.lookAt(0, 0.5, 0.4); }},
    {n: 'Órbita', f: (u, c) => { const a = -0.9 + u * 1.8; c.fov = 50; c.position.set(Math.sin(a) * 11, 6, Math.cos(a) * 11); c.lookAt(0, 0.5, 0.2); }},
    {n: 'Atardecer', f: (u, c) => { c.fov = 58; c.position.set(-2, 4 + u * 3, -12 - u * 5); c.lookAt(1, 2, 12); }},
    // tomas fijas desde arriba (la cámara no se mueve)
    ...[['Cenital fijo', 17, 0, 45], ['Cenital cercano', 10, 0, 45], ['Cenital rostro', 6.5, -1.5, 42], ['Cenital amplio con olas', 34, 3, 50], ['Cenital horizontal', 13, 0, 46, true]]
      .map(([n, y, z, fov, acostado]) => ({n, f: (u, c) => { c.fov = fov; c.up.set(acostado ? 1 : 0, 0, acostado ? 0 : -1); c.position.set(0, y, z); c.lookAt(0, 0, z); }})),
    {n: 'Hacia la selva', f: (u, c) => { c.fov = 55; c.position.set(5 - u * 7, 3 + u * 1.5, 14 - u * 2); c.lookAt(0, 3, -12); }},
    {n: 'Entre las hojas', f: (u, c) => { c.fov = 50; c.position.set(-6 + u * 4, 4.5, -18.5); c.lookAt(0, 0.8, 4); }},
    {n: 'Panorámica de la selva', f: (u, c) => { c.fov = 60; c.position.set(-16 + u * 32, 11 - u * 2, 12); c.lookAt(-6 + u * 12, 4, -40); }}
  ];
  const CORTES = [[0, 6], [9.6, 11], [12, 7], [21.6, 1], [24, 8], [31.2, 13], [33.6, 6]];   // [segundo, toma]: casi todo desde arriba

  KD.scenes.playa = {
    title: 'Náufrago en la playa',
    duration: DUR,
    background: 0xffa878,
    fog: [60, 390],
    ownBackground: true, hideFloor: true, pop: false, sway: 0,
    fields: CAMPOS,
    toggles: [{id: 'textos', label: 'Textos', value: true}, {id: 'sonido', label: 'Olas y música', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Edit automático'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [{at: 0, gesture: 'naufrago', dur: 100000}],

    setup(S) {
      ST = {S, previo: 0};
      S.camera.near = 0.1; S.camera.far = 900; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0xffe0d0); L.amb.intensity = 0.65; L.key.color.set(0xffc58a); L.key.intensity = 1.35; L.key.position.set(5, 9, 8); L.back.intensity = 0.5; L.rim.intensity = 0.8;
      const sh = L.key.shadow; sh.mapSize.set(2048, 2048); if (sh.map) { sh.map.dispose(); sh.map = null; }
      Object.assign(sh.camera, {left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 40}); sh.camera.updateProjectionMatrix();
      const mundo = new THREE.Group(); S.props.add(mundo); playa(mundo); flora(mundo); selva(mundo); agua(mundo);
      ST.textos = CAMPOS.map(c => { const s = String(KD.fields.get(S.sceneName, c)).trim(); return s ? capa(S, 600, 220, rotulo(s), 30) : null; });
      ST.vineta = capa(S, 256, 256, lienzo(256, 256, g => { const r = g.createRadialGradient(128, 128, 70, 128, 128, 185); r.addColorStop(0, 'rgba(255,140,60,0.03)'); r.addColorStop(1, 'rgba(40,0,50,0.65)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }), 25);
      ST.flash = capa(S, 1, 1, null, 40); ST.flash.material.color.set(0xffffff);
    },

    update(t, S) {
      if (!ST) return;
      moverAgua(t); moverSelva(t);
      ST.nubes.forEach((n, i) => { n.position.x += Math.sin(t * 0.2 + i) * 0.01; });
      ST.palmas.forEach((p, i) => { p.rotation.z = Math.sin(t * 1.3 + i) * 0.07; p.rotation.x = Math.sin(t * 1.7 + i * 2) * 0.04; });
      const c = cangrejoEn(t), sobre = suave((1.9 - Math.abs(c.x)) / 1.1);                      // cuánto está encima de KD
      const respira = Math.sin(t * 1.6) * 0.04 * sobre, pasos = Math.sin(t * 17) * c.andando;
      ST.cangrejo.position.set(c.x, 0.25 + 0.82 * sobre + Math.max(0, hondo(c.z, t) - 0.25) * (1 - sobre) + respira + Math.abs(pasos) * 0.04, c.z);
      const lado = c.andando > 0 ? Math.atan2(c.dx, c.dz) + PI / 2 : ST.cangrejo.rotation.y;    // los cangrejos caminan de lado
      let giro = lado - ST.cangrejo.rotation.y; giro = Math.atan2(Math.sin(giro), Math.cos(giro));
      ST.cangrejo.rotation.y += giro * 0.12; ST.cangrejo.rotation.z = pasos * 0.05;
      ST.patas.forEach((p, n) => { p.rotation.z = Math.sin(t * 17 + n * 2.1) * 0.45 * c.andando + Math.sin(t * 2.3 + n) * 0.06; });
      const bz = Math.max(-1, frente(5, t) + 1.2);
      ST.botella.position.set(3.8 + Math.sin(t) * 0.3, 0.3 + hondo(bz, t), bz); ST.botella.rotation.set(Math.sin(t * 2) * 0.3, t * 0.3, PI / 2 + Math.sin(t * 2.7) * 0.2);
      ST.gaviotas.forEach((g, i) => { const a = t * (0.25 + i * 0.03) + i * 1.4, r = 14 + i * 4; g.position.set(Math.cos(a) * r, 22 + i * 1.5 + Math.sin(t + i), Math.sin(a) * r + 14); g.rotation.y = -a;
        g.alas.forEach((al, j) => { al.rotation.z = (j ? 1 : -1) * Math.sin(t * 7 + i) * 0.5; }); });
      if (S.on('sonido') && t > ST.previo && t - ST.previo < 0.5) sonido(t, ST.previo);
      ST.previo = t;
    },

    camera(t, cam, S) {
      if (!ST) return;
      const sel = S.opt('camara') || 'auto', corte = CORTES.reduce((n, c, i) => (t >= c[0] ? i : n), 0), ini = CORTES[corte][0], u = lim((t - ini) / ((CORTES[corte + 1] ? CORTES[corte + 1][0] : DUR) - ini));
      cam.up.set(0, 1, 0);
      TOMAS[sel === 'auto' ? CORTES[corte][1] : +sel].f(sel === 'auto' ? u : 0.5, cam);
      if (cam.aspect < 1) cam.fov *= 1.15;                                                     // formato vertical: un poco más abierto
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); S.rig.head.visible = true;
      const alto = 2 * Math.tan(cam.fov * PI / 360), ancho = alto * cam.aspect, base = Math.min(ancho, alto);
      const poner = (m, x, y, sx, sy = sx) => { m.position.set(x, y, -1).applyMatrix4(cam.matrixWorld); m.quaternion.copy(cam.quaternion); m.scale.set(sx, sy, 1); };
      const inicios = [0.2, 14.4, 28.8], fines = [14.4, 28.8, DUR + 1];
      ST.textos.forEach((m, i) => { if (!m) return; const v = t - inicios[i]; m.visible = S.on('textos') && v >= 0 && t < fines[i];
        poner(m, 0, -alto * 0.3, base * 0.94 * Math.max(0.001, suave(v / 0.6))); });
      poner(ST.vineta, 0, 0, ancho, alto);
      const fl = sel === 'auto' ? Math.exp(-(t - ini) * 14) * 0.6 : 0; ST.flash.visible = fl > 0.02; ST.flash.material.opacity = fl; poner(ST.flash, 0, 0, ancho, alto);
    }
  };
})();