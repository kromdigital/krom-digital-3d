// ESCENA + GESTOS: "Trineo" — KD vuela en trineo sobre una ciudad nevada de noche.
// Instalar: js/scenes/trineo.js y en index.html: <script src="js/scenes/trineo.js"></script>
// Todo se calcula a partir del tiempo, así que se graba igual cada vez.
(function () {
  const PI = Math.PI, TAU = PI * 2, DUR = 20, VEL = 22;
  const FILAS = 24, PASO = 16, LARGO = FILAS * PASO, SUELO = -50;
  const mod = (a, n) => ((a % n) + n) % n;
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, metalness = 0.2, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({color, metalness, roughness, ...extra});
  const glow = color => new THREE.MeshBasicMaterial({color});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const caja = (p, w, h, d, m, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const tubo = (p, pts, r, m) => put(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), 80, r, 16), m);
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };

  // ---------- Vuelo ----------
  const vuelo = t => V(4 * Math.sin(t * 0.5), 1.4 * Math.sin(t * 0.8), 0);
  const MANOS = [V(-0.7, 2.3, 1.15), V(0.7, 2.3, 1.15)];
  let ST = null;

  function ponerTrineo(t) {
    ST.trineo.position.copy(vuelo(t));
    ST.trineo.rotation.set(-0.11 * Math.cos(t * 0.8), 0.09 * Math.cos(t * 0.5), -0.18 * Math.cos(t * 0.5));
    ST.trineo.updateMatrixWorld(true);
  }

  // ---------- Pose del piloto ----------
  const G = KD.gestures;
  G.conducirTrineo = (r, lt, w) => {
    if (!r.legs) return;
    const enEscena = ST && ST.S.current === KD.scenes.trineo;
    r.to(r.legs.L.hip, 'x', -1.57, w); r.to(r.legs.R.hip, 'x', -1.57, w); r.to(r.legs.L.hip, 'z', -0.12, w); r.to(r.legs.R.hip, 'z', 0.12, w);
    r.to(r.legs.L.knee, 'x', 1.5, w); r.to(r.legs.R.knee, 'x', 1.5, w);
    r.to(r.head, 'y', Math.sin(lt * 0.7) * 0.25, w);
    r.to(r.tie, 'x', -0.55 - Math.sin(lt * 15) * 0.2, w); r.to(r.tie, 'z', Math.sin(lt * 9) * 0.4, w);
    if (!enEscena) {                                   // en otras escenas: solo la pose
      [r.armL, r.armR].forEach(a => { r.to(a.sh, 'x', -0.9, w); r.to(a.el, 'x', -0.7, w); });
      return;
    }
    ponerTrineo(lt);
    const T = ST.trineo, asiento = T.localToWorld(V(0, 0.25, 0)), q = T.quaternion.clone();
    Object.assign(r.base, {x: asiento.x, y: asiento.y, z: asiento.z, yaw: 0, scale: 1});
    r.bob = 0; r.body.y = 0;
    ['x', 'y', 'z'].forEach(a => r.to(r.root, a, T.rotation[a], 1));
    const inv = q.invert();
    [r.armL, r.armR].forEach((brazo, i) => {           // las manos sujetan las riendas
      const p = T.localToWorld(MANOS[i].clone()).sub(asiento).applyQuaternion(inv).add(asiento);
      r.alcanzar(brazo, p.x, p.y, p.z, 1);
    });
    r.snap();
  };
  const fija = r => { if (ST && ST.S.current === KD.scenes.trineo) r.snap(); };
  G.trineoSaludar = (r, lt, w) => { r.to(r.armR.sh, 'x', -0.2, w); r.to(r.armR.sh, 'z', 2.35, w); r.to(r.armR.el, 'x', -0.7 + Math.sin(lt * 11) * 0.35, w); r.to(r.head, 'z', 0.15, w); fija(r); };
  G.trineoMirarAbajo = (r, lt, w) => { r.to(r.head, 'x', 0.4, w); r.to(r.head, 'y', 0.8, w); fija(r); };
  G.trineoFestejar = (r, lt, w) => { [[r.armL, -1], [r.armR, 1]].forEach(([a, s]) => { r.to(a.sh, 'x', -0.2, w); r.to(a.sh, 'z', s * 2.6, w); r.to(a.el, 'x', -0.4 + Math.sin(lt * 10) * 0.25, w); }); fija(r); };

  // ---------- Trineo y renos ----------
  function construirTrineo(T) {
    const rojo = mat(0xc1121f, 0.6, 0.25, {emissive: 0x2a0306}), oro = mat(0xe3b341, 0.9, 0.25, {emissive: 0x3a2a05}), cuero = mat(0x3a1f16, 0.1, 0.8);
    caja(T, 2.8, 0.25, 3.8, rojo, 0, 0.32, 0.2);
    [-1, 1].forEach(s => {
      const sh = new THREE.Shape();                    // costado con curva (x de la forma = z del trineo)
      sh.moveTo(-1.8, 0.3); sh.lineTo(2.0, 0.3); sh.quadraticCurveTo(2.8, 0.8, 2.3, 2.1); sh.quadraticCurveTo(1.9, 1.25, 1.2, 1.25); sh.lineTo(-0.5, 1.25);
      sh.quadraticCurveTo(-1.1, 1.4, -1.3, 2.6); sh.quadraticCurveTo(-2.3, 2.5, -1.8, 0.3);
      put(T, new THREE.ExtrudeGeometry(sh, {depth: 0.16, bevelEnabled: false}), rojo, s * 1.4 + 0.08, 0, 0).rotation.y = -PI / 2;
      tubo(T, [[s * 1.45, -0.45, -2.3], [s * 1.45, -0.55, 0], [s * 1.45, -0.45, 2.2], [s * 1.45, 0.1, 3.1], [s * 1.45, 0.7, 2.7]], 0.11, oro);   // patines
      [-1.2, 1.4].forEach(z => tubo(T, [[s * 1.45, -0.52, z], [s * 1.35, 0.3, z]], 0.07, oro));
      tubo(T, [[s * 1.5, 2.15, 2.3], [s * 1.5, 1.3, 1.4], [s * 1.5, 1.3, 0.2], [s * 1.5, 1.6, -0.8], [s * 1.5, 2.65, -1.35]], 0.07, oro);
      const emb = new THREE.Group(); emb.position.set(s * 1.51, 0.75, 0.2); emb.rotation.y = s * PI / 2; T.add(emb);
      put(emb, new THREE.CircleGeometry(0.42, 32), glow(0x050507));
      put(emb, new THREE.TorusGeometry(0.42, 0.045, 8, 32), glow(KD.config.TIE));
      const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, 0.16, 0.04); emb.add(kd);
      put(T, new THREE.SphereGeometry(0.2, 12, 10), glow(0xffd58a), s * 1.45, 2.1, 2.3);        // faroles
    });
    const terciopelo = mat(0xa30f26, 0.05, 0.9, {emissive: 0x22030a});
    caja(T, 2.6, 0.75, 1.2, cuero, 0, 0.82, -0.05); caja(T, 2.5, 0.25, 1.15, terciopelo, 0, 1.32, -0.05);      // banca y cojín
    caja(T, 2.5, 1.7, 0.25, terciopelo, 0, 2.25, -0.57);                                                      // respaldo
    tubo(T, [[-1.3, 1.5, -0.57], [-1.3, 3.0, -0.57], [0, 3.3, -0.57], [1.3, 3.0, -0.57], [1.3, 1.5, -0.57]], 0.09, oro);
    for (let i = 0; i < 12; i++) put(T, new THREE.SphereGeometry(0.06, 8, 6), oro, -0.9 + (i % 4) * 0.6, 1.85 + Math.floor(i / 4) * 0.45, -0.43);
    caja(T, 2.5, 0.2, 1.0, cuero, 0, 0.85, 0.95);                                                             // reposapiés
    const bola = new THREE.SphereGeometry(0.09, 8, 6), colores = [0xff3b5c, 0x3aff7a, 0xffd23b, 0x35d8ff].map(glow);
    ST.focos = [];
    [-1, 1].forEach(s => { for (let i = 0; i < 16; i++) ST.focos.push(put(T, bola, colores[i % 4], s * 1.56, 0.42 + Math.sin(i * PI / 3) * 0.08, -1.7 + i * 0.25)); });   // guirnalda
    const saco = put(T, new THREE.SphereGeometry(0.95, 20, 14), mat(0x6b4a2b, 0, 0.9), 0, 1.75, -1.9); saco.scale.set(1.2, 1, 0.8);
    [0xc1121f, 0x1d8a4a, 0x2a6df4, 0xe3b341].forEach((c, i) => {                                  // regalos
      const g = new THREE.Group(); g.position.set(-0.8 + i * 0.53, 2.65 + (i % 2) * 0.25, -1.9); g.rotation.set(0.2, i, 0.15 * (i - 1.5)); T.add(g);
      caja(g, 0.55, 0.55, 0.55, mat(c)); caja(g, 0.57, 0.57, 0.12, glow(0xf2f2f2)); caja(g, 0.12, 0.57, 0.57, glow(0xf2f2f2));
    });
  }
  function reno(lider) {
    const g = new THREE.Group(), piel = mat(0x8a5a35, 0, 0.9), claro = mat(0xd9c3a0, 0, 0.9), osc = mat(0x2b1a10, 0, 0.9);
    caja(g, 0.8, 0.85, 1.7, piel); caja(g, 0.4, 0.9, 0.4, piel, 0, 0.6, 0.8).rotation.x = 0.4;
    caja(g, 0.55, 0.55, 0.75, piel, 0, 1.15, 1.15); caja(g, 0.82, 0.12, 0.3, glow(KD.config.TIE), 0, 0.45, 0.8);
    put(g, new THREE.SphereGeometry(lider ? 0.2 : 0.12, 12, 10), lider ? glow(0xff2030) : osc, 0, 1.1, 1.6);
    caja(g, 0.25, 0.3, 0.15, claro, 0, 0.2, -0.9);
    [-1, 1].forEach(s => {
      tubo(g, [[s * 0.15, 1.4, 1.0], [s * 0.45, 1.85, 0.85], [s * 0.55, 2.3, 1.1]], 0.05, claro);
      tubo(g, [[s * 0.45, 1.85, 0.85], [s * 0.75, 2.05, 0.7]], 0.04, claro);
    });
    for (let i = -2; i <= 2; i++) put(g, new THREE.SphereGeometry(0.09, 8, 6), mat(0xe3b341, 0.9, 0.2, {emissive: 0x4a3505}), i * 0.2, 0.3, 1.05);   // cascabeles
    [-1, 1].forEach(s => { put(g, new THREE.SphereGeometry(0.06, 8, 6), glow(0x050507), s * 0.28, 1.25, 1.35); caja(g, 0.1, 0.3, 0.18, piel, s * 0.33, 1.5, 0.95).rotation.z = -s * 0.5; });
    g.userData.patas = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
      const p = new THREE.Group(); p.position.set(s * 0.28, -0.3, f * 0.6); g.add(p);
      caja(p, 0.2, 0.55, 0.22, piel, 0, -0.25, 0); const rod = new THREE.Group(); rod.position.y = -0.52; p.add(rod); p.rodilla = rod; caja(rod, 0.15, 0.5, 0.17, piel, 0, -0.23, 0); caja(rod, 0.2, 0.16, 0.24, osc, 0, -0.52, 0);
      return p;
    });
    return g;
  }

  // ---------- Ciudad nevada ----------
  function ciudad(mundo) {
    const texs = [0, 1, 2, 3].map(k => {
      const t = lienzo(64, 128, g => {
        g.fillStyle = '#10152a'; g.fillRect(0, 0, 64, 128);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
          const a = azar(k * 200 + y * 8 + x);
          g.fillStyle = a > 0.6 ? (a > 0.88 ? '#9fd8ff' : '#ffd58a') : '#1b2340'; g.fillRect(x * 8 + 2, y * 8 + 2, 4, 5);
          g.fillStyle = '#10152a'; g.fillRect(x * 8 + 3.8, y * 8 + 2, 0.4, 5); g.fillRect(x * 8 + 2, y * 8 + 4, 4, 0.4);
          g.fillStyle = '#8d9ac4'; g.fillRect(x * 8 + 1.5, y * 8 + 7, 5, 0.6);
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshBasicMaterial({map: t});
    });
    const techo = glow(0x222a44), nieve = glow(0xaebbe0), pino = glow(0x14553a), foco = [0xff3b5c, 0xffd23b, 0x35d8ff].map(glow);
    const bola = new THREE.SphereGeometry(0.35, 6, 4);
    ST.filas = [];
    for (let f = 0; f < FILAS; f++) {
      const g = new THREE.Group(); mundo.add(g); ST.filas.push(g);
      for (let c = -7; c <= 7; c++) {
        const x = c * 14, n = f * 31 + c + 8;
        if (!c) continue;                              // avenida central
        if (azar(n) < 0.08) {                          // plaza con árbol de navidad
          put(g, new THREE.ConeGeometry(3.5, 10, 10), pino, x, SUELO + 5, 0);
          for (let i = 0; i < 12; i++) { const u = i / 12, a = i * 2.4, r = 3.5 * (1 - u); put(g, bola, foco[i % 3], x + Math.cos(a) * r, SUELO + u * 10, Math.sin(a) * r); }
          put(g, bola, foco[1], x, SUELO + 10.3, 0).scale.setScalar(2.5);
          continue;
        }
        const w = 7 + azar(n + 1) * 4, h = 7 + azar(n + 2) * azar(n + 3) * 30, geo = new THREE.BoxGeometry(w, h, w), uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * h / 24);
        const lado = texs[n % 4 < 0 ? 0 : n % 4];
        put(g, geo, [lado, lado, techo, techo, lado, lado], x, SUELO + h / 2, 0).castShadow = false;
        caja(g, w + 0.4, 0.5, w + 0.4, nieve, x, SUELO + h + 0.2, 0).castShadow = false;
        if (n % 3 === 0) caja(g, 1.2, 2, 1.2, techo, x + w / 4, SUELO + h + 1.4, 0);
        if (n % 4 === 0) for (let i = 0; i < 6; i++) put(g, bola, foco[i % 3], x - w / 2 + i * w / 5, SUELO + h + 0.6, -w / 2);
      }
      [-6, 6].forEach(x => [-4, 4].forEach(z => put(g, bola, foco[1], x, SUELO + 3, z)));       // faroles
      if (f % 2 === 0) for (let i = 0; i <= 20; i++) { const u = i / 20; put(g, bola, foco[i % 3], -8 + u * 16, SUELO + 10 - 10 * u * (1 - u), 0); }
      caja(g, 210, 0.1, 2.5, glow(0x3a3550), 0, SUELO + 0.1, PASO / 2);                          // calle transversal
    }
    caja(mundo, 240, 0.1, 800, glow(0x141a30), 0, SUELO - 0.1, 0);
    ST.autos = [];
    for (let i = 0; i < 30; i++) {
      const s = i % 2 ? 1 : -1, a = new THREE.Group(); a.position.set(s * 2.5, SUELO + 0.6, 0); mundo.add(a);
      caja(a, 1.6, 0.8, 3, mat(0x2a6df4));
      caja(a, 1.4, 0.3, 0.2, glow(0xfff2c8), 0, 0, s * -1.6); caja(a, 1.4, 0.3, 0.2, glow(0xff2a3a), 0, 0, s * 1.6);
      ST.autos.push({a, z0: i * LARGO / 30, v: s * 9});
    }
  }
  function puntos(p, n, color, size, tex) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const o = new THREE.Points(geo, new THREE.PointsMaterial({color, size, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    o.frustumCulled = false; p.add(o); return o;
  }

  // ---------- Cámaras: posición y punto de mira respecto al trineo ----------
  const TOMAS = [
    {t: 0,    n: 'Persecución',   p: [6, 5, -15],    m: [0, 1, 7],    fov: 52},
    {t: 3,    n: 'De frente',     p: [6, 4, 27],     m: [0, 1.5, 6],  fov: 45},
    {t: 6,    n: 'Sentado (perfil)', p: [10, 3.6, 1], m: [0, 2.2, 0.5], fov: 40},
    {t: 7.7,  n: 'Lateral',       p: [28, 3, 7],     m: [0, 1, 6],    fov: 45},
    {t: 9,    n: 'Piloto (cara)', p: [3, 4, 7],      m: [0, 2.6, 0],  fov: 45},
    {t: 11.5, n: 'Desde arriba',  p: [5, 24, -12],   m: [0, -6, 9],   fov: 55},
    {t: 14,   n: 'Primera persona', p: [0, 4.4, 0],  m: [0, 0.5, 16],   fov: 75},
    {t: 16,   n: 'Luna',          p: [46, -2, 6],    m: [0, 3, 6],    fov: 40},
    {t: 18.2, n: 'Panorámica',    p: [24, 12, -30],  m: [-8, 0, 18],  fov: 58}
  ];

  KD.scenes.trineo = {
    title: 'Trineo sobre la ciudad',
    duration: DUR,
    background: 0x0b1230,
    fog: [70, 230],
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'mensaje', label: 'Mensaje', value: 'FELIZ NAVIDAD'}],
    toggles: [{id: 'nieve', label: 'Nieve', value: true}, {id: 'renos', label: 'Renos', value: true}, {id: 'gorro', label: 'Gorro y bufanda', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [
      {at: 0,    gesture: 'conducirTrineo',   dur: 100000},
      {at: 3.4,  gesture: 'trineoSaludar',    dur: 2.2},
      {at: 9.3,  gesture: 'trineoFestejar',   dur: 1.8},
      {at: 11.8, gesture: 'trineoMirarAbajo', dur: 1.8},
      {at: 17,   gesture: 'trineoSaludar',    dur: 2.4}
    ],

    setup(S) {
      ST = {S};
      S.camera.near = 0.1; S.camera.far = 900; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0x8c9cff); L.amb.intensity = 0.6; L.key.color.set(0xdfe6ff); L.key.intensity = 1.1; L.key.position.set(-8, 12, 7); L.back.intensity = 0.6; L.rim.intensity = 0.8;
      const mundo = new THREE.Group(); S.props.add(mundo);
      ciudad(mundo);
      ST.trineo = new THREE.Group(); S.props.add(ST.trineo); construirTrineo(ST.trineo);
      ST.renos = [];
      if (S.on('renos')) [[-1.5, 7], [1.5, 7], [-1.5, 11], [1.5, 11], [0, 15]].forEach(([x, z], i) => {
        const r = reno(i === 4); r.position.set(x, 0.9, z); ST.trineo.add(r); ST.renos.push(r);
      });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ST.renos.length * 6), 3));
      ST.riendas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color: 0xe3b341})); ST.riendas.frustumCulled = false; ST.trineo.add(ST.riendas);

      const brillo = lienzo(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
      ST.estela = puntos(S.props, 260, 0xffd86b, 0.7, brillo);
      ST.nieve = puntos(S.props, 900, 0xffffff, 0.3, brillo);
      const estrellas = puntos(S.props, 600, 0xffffff, 2.2, brillo); estrellas.material.fog = false;
      for (let i = 0; i < 600; i++) { const a = azar(i) * TAU; estrellas.geometry.attributes.position.setXYZ(i, Math.cos(a) * 500, 10 + azar(i + 1) * 300, Math.sin(a) * 500); }
      const crateres = lienzo(1024, 512, g => { g.fillStyle = '#e8eeff'; g.fillRect(0, 0, 1024, 512);
        for (let i = 0; i < 220; i++) { g.fillStyle = 'rgba(120,135,180,' + (0.1 + azar(i) * 0.25) + ')'; g.beginPath(); g.arc(azar(i + 1) * 1024, azar(i + 2) * 512, 3 + azar(i + 3) * azar(i + 4) * 40, 0, TAU); g.fill(); } });
      put(S.props, new THREE.SphereGeometry(36, 64, 48), new THREE.MeshBasicMaterial({map: crateres, fog: false}), -300, 30, 20);
      const halo = (color, tam, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: brillo, color, opacity: op, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})); sp.scale.set(tam, tam, 1); return sp; };
      const h = halo(0x9db4ff, 170, 0.45); h.position.set(-300, 30, 20); S.props.add(h);

      const aur = lienzo(512, 128, g => {
        for (let x = 0; x < 512; x += 2) {
          const top = 25 + 22 * Math.sin(x * TAU * 3 / 512) + 10 * Math.sin(x * TAU * 11 / 512), f = g.createLinearGradient(0, top, 0, 120);
          f.addColorStop(0, 'rgba(150,80,255,0)'); f.addColorStop(0.6, 'rgba(60,255,180,' + (0.25 + 0.2 * azar(x)) + ')'); f.addColorStop(1, 'rgba(40,200,255,0)');
          g.fillStyle = f; g.fillRect(x, top, 2, 120 - top);
        }
      });
      ST.aurora = put(S.props, new THREE.CylinderGeometry(450, 450, 170, 64, 1, true), new THREE.MeshBasicMaterial({map: aur, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}), 0, 75, 0);
      ST.fuegos = [0xff4a6a, 0x4aff9a, 0xffd23b, 0x4ac8ff, 0xd07aff, 0xffffff].map(c => { const o = puntos(S.props, 90, c, 2.2, brillo); o.material.fog = false; return o; });

      ST.bufanda = [];
      if (S.on('gorro')) {
        const b = new THREE.Group(), verde = mat(0x147a45, 0, 0.9), blanco = mat(0xf2f2f2, 0, 0.9);
        put(b, new THREE.TorusGeometry(0.34, 0.13, 10, 24), verde, 0, 2.93, 0).rotation.x = PI / 2;
        for (let i = 0; i < 7; i++) ST.bufanda.push(caja(b, 0.34, 0.1, 0.34, i % 2 ? blanco : verde, 0.35, 2.9, -0.4 - i * 0.3));
        S.rig.attach(S.rig.root, b);
      }
      if (S.on('gorro') && S.rig.head) {              // se quita solo al cambiar de escena
        const gorro = new THREE.Group(); gorro.position.set(0, 0.92, 0); gorro.rotation.z = -0.18;
        put(gorro, new THREE.ConeGeometry(0.62, 1.1, 24), mat(0xc1121f), 0, 0.55, 0);
        put(gorro, new THREE.TorusGeometry(0.6, 0.14, 10, 32), mat(0xf2f2f2), 0, 0.04, 0).rotation.x = PI / 2;
        put(gorro, new THREE.SphereGeometry(0.2, 16, 12), mat(0xf2f2f2), 0, 1.15, 0);
        S.rig.attach(S.rig.head, gorro);
      }
      ST.globos = [0xd6202f, 0x2a6df4, null, 0x1d8a4a, 0x9b5cff].map((c, i) => { if (c === null) return null;   // hueco: aquí no va ningún globo
        const g = new THREE.Group(); S.props.add(g);
        put(g, new THREE.SphereGeometry(4, 32, 24), mat(c, 0.1, 0.6, {emissive: c, emissiveIntensity: 0.35})).scale.y = 1.15; caja(g, 1.6, 1.2, 1.6, mat(0x6b4a2b), 0, -6.6, 0);
        [-0.7, 0.7].forEach(x => tubo(g, [[x * 3, -3, 0], [x, -6, 0]], 0.05, mat(0x888888))); put(g, new THREE.SphereGeometry(0.5, 8, 6), glow(0xffa030), 0, -5, 0);
        g.userData.base = [(i % 2 ? 1 : -1) * (38 + i * 7), -8 + (i % 3) * 7, -40 + i * 34]; return g; }).filter(Boolean);

      ST.caen = [0xc1121f, 0x1d8a4a, 0x2a6df4, 0xe3b341, 0x9b5cff, 0xff6ad2].map(c => { const g = new THREE.Group(); S.props.add(g);
        caja(g, 0.9, 0.9, 0.9, mat(c, 0.2, 0.5, {emissive: c, emissiveIntensity: 0.3})); caja(g, 0.94, 0.94, 0.2, glow(0xf2f2f2)); caja(g, 0.2, 0.94, 0.94, glow(0xf2f2f2));
        put(g, new THREE.SphereGeometry(1.1, 24, 12, 0, TAU, 0, PI / 2), mat(0xf2f2f2, 0, 0.8, {side: THREE.DoubleSide}), 0, 1.7, 0);
        [-1, 1].forEach(x => tubo(g, [[x * 0.4, 0.45, 0], [x * 1.05, 1.75, 0]], 0.02, glow(0xf2f2f2))); return g; });

      ST.fugaces = [0, 1, 2].map(() => { const m = put(S.props, new THREE.CylinderGeometry(0.9, 0, 45, 8), new THREE.MeshBasicMaterial({color: 0xdfeaff, transparent: true, fog: false, blending: THREE.AdditiveBlending, depthWrite: false})); m.rotation.x = 1.25; return m; });
      ST.faroles = [-1, 1].map(x => { const sp = halo(0xffc860, 1.7, 0.9); sp.position.set(x * 1.45, 2.1, 2.3); ST.trineo.add(sp); return sp; });
      if (ST.renos[4]) { ST.nariz = halo(0xff2030, 1.6, 0.9); ST.nariz.position.set(0, 1.1, 1.75); ST.renos[4].add(ST.nariz); }

      const env = lienzo(512, 256, g => { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#1b2a66'); f.addColorStop(0.5, '#8a7ab8'); f.addColorStop(1, '#0a0c16'); g.fillStyle = f; g.fillRect(0, 0, 512, 256);
        g.fillStyle = '#fff'; g.fillRect(60, 50, 90, 40); g.fillStyle = '#ffd58a'; g.fillRect(300, 100, 120, 24); });
      env.mapping = THREE.EquirectangularReflectionMapping;
      [ST.trineo].forEach(gr => gr.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; o.receiveShadow = true; if (o.material.metalness > 0.5) o.material.envMap = env; }));
      const sh = L.key.shadow; sh.mapSize.set(2048, 2048); if (sh.map) { sh.map.dispose(); sh.map = null; }
      Object.assign(sh.camera, {left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 60}); sh.camera.updateProjectionMatrix();
      ST.texto = KD.textPlane(S.parts('mensaje')); S.props.add(ST.texto);
    },

    update(t, S) {
      if (!ST) return;
      ponerTrineo(t);
      const d = VEL * t, p = vuelo(t);
      ST.filas.forEach((g, i) => { g.position.z = mod(i * PASO - d + 144, LARGO) - 144; });
      ST.autos.forEach(o => { o.a.position.z = mod(o.z0 - d + o.v * t + 144, LARGO) - 144; });

      const R = ST.riendas.geometry.attributes.position;
      ST.renos.forEach((r, i) => {                     // galope y riendas
        r.position.y = 0.9 + Math.sin(t * 8 - r.position.z * 0.6) * 0.18;
        r.userData.patas.forEach((q, k) => { const f = t * 8 + (k > 1 ? PI : 0) + i; q.rotation.x = Math.sin(f) * 0.7; q.rodilla.rotation.x = Math.max(0, Math.cos(f)) * 1.2; });
        r.rotation.x = Math.sin(t * 8 - r.position.z * 0.6 + 1) * 0.09;
        const mano = MANOS[r.position.x > 0 ? 1 : 0];
        R.setXYZ(i * 2, mano.x, mano.y, mano.z); R.setXYZ(i * 2 + 1, r.position.x, r.position.y + 0.5, r.position.z + 0.8);
      });
      R.needsUpdate = true;

      const E = ST.estela.geometry.attributes.position;          // polvo mágico detrás del trineo
      for (let i = 0; i < E.count; i++) {
        const e = mod(t * 0.7 + azar(i), 1), q = vuelo(t - e * 1.4), s = i % 2 ? 1.45 : -1.45;
        E.setXYZ(i, q.x + s + (azar(i + 1) - 0.5) * 2.5 * e, q.y - 0.4 + (azar(i + 2) - 0.5) * 2 * e, -2 - e * 24);
      }
      E.needsUpdate = true;
      ST.nieve.visible = S.on('nieve');
      const N = ST.nieve.geometry.attributes.position;
      for (let i = 0; i < N.count; i++) N.setXYZ(i, (azar(i) - 0.5) * 70 + Math.sin(t + i), mod(azar(i + 1) * 40 - t * 3, 40) - 18, mod(azar(i + 2) * 80 - d * 0.6, 80) - 35);
      N.needsUpdate = true;

      ST.bufanda.forEach((m, i) => { m.position.x = 0.35 + Math.sin(t * 9 - i * 0.8) * 0.05 * i; m.position.y = 2.9 + Math.sin(t * 12 - i) * 0.035 * i; });
      ST.focos.forEach((m, i) => { m.scale.setScalar(Math.sin(t * 6 + i * 1.6) > 0 ? 1.25 : 0.7); });
      ST.aurora.rotation.y = t * 0.015;
      ST.fuegos.forEach((o, k) => {
        const e = mod(t - k * 0.65, 3.9), A = o.geometry.attributes.position, rad = 13 * (1 - Math.exp(-3 * e));
        o.visible = e < 1.7; o.material.opacity = Math.max(0, 1 - e / 1.7);
        const cx = (k % 2 ? 1 : -1) * (35 + k * 6), cy = -6 + (k % 3) * 8, cz = 80 - (k % 3) * 55;
        for (let i = 0; i < A.count; i++) {
          const y = 1 - 2 * (i + 0.5) / A.count, q = Math.sqrt(1 - y * y), a = i * 2.4;
          A.setXYZ(i, cx + Math.cos(a) * q * rad, cy + y * rad - 2.5 * e * e, cz + Math.sin(a) * q * rad);
        }
        A.needsUpdate = true;
      });
      ST.faroles.forEach((f, i) => f.scale.setScalar(1.7 + Math.sin(t * 13 + i * 2) * 0.25));
      if (ST.nariz) ST.nariz.scale.setScalar(1.6 + Math.sin(t * 5) * 0.4);
      ST.globos.forEach((g, i) => { const b = g.userData.base; g.position.set(b[0] + Math.sin(t * 0.3 + i) * 2, b[1] + Math.sin(t * 0.8 + i * 2) * 1.5, b[2] - t * 3); g.rotation.y = t * 0.2 + i; });
      ST.caen.forEach((g, i) => { const e = mod(t * 0.3 + i / 6, 1), q = vuelo(t - e * 2);
        g.position.set(q.x + Math.sin(i * 2.4) * 9 * e, q.y - 0.5 - e * 30, -4 - e * 30); g.rotation.set(0, t + i, Math.sin(t * 2 + i) * 0.2); g.scale.setScalar(Math.min(1, e * 6)); });
      ST.fugaces.forEach((m, i) => { const e = mod(t * 0.3 + i * 0.37, 1); m.visible = e < 0.35; m.position.set(-180 + i * 160 + e * 40, 150 - e * 220, 330 - e * 300); m.material.opacity = Math.max(0, Math.sin(e / 0.35 * PI)); });
      ST.texto.visible = String(KD.fields.get(S.sceneName, KD.scenes.trineo.fields[0])).trim() !== '';   // sin texto no hay recuadro
      ST.texto.position.set(p.x, p.y + 8, 0); ST.texto.quaternion.copy(S.camera.quaternion);
      ST.texto.scale.setScalar(Math.max(0.001, KD.easeOutBack(Math.min(1, Math.max(0, t - 0.6)))));
    },

    camera(t, cam, S) {
      const sel = S.opt('camara') || 'auto';
      let k = 0;
      if (sel === 'auto') TOMAS.forEach((c, i) => { if (t >= c.t) k = i; }); else k = +sel;
      const c = TOMAS[k], p = vuelo(t);
      cam.up.set(0, 1, 0); cam.fov = c.fov; cam.updateProjectionMatrix();
      cam.position.set(p.x + c.p[0], p.y + c.p[1], c.p[2]);
      cam.lookAt(p.x + c.m[0], p.y + c.m[1], c.m[2]);
      S.rig.head.visible = c.n !== 'Primera persona';
    }
  };
})();