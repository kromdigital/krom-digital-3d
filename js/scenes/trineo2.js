// ESCENA: "Trineo 2" — KD lanza regalos que se abren en el suelo y muestran los servicios de KROM DIGITAL.
// Instalar: js/scenes/trineo2.js y en index.html: <script src="js/scenes/trineo2.js"></script>
(function () {
  const PI = Math.PI, TAU = PI * 2, DUR = 28, VEL = 22;
  const FILAS = 24, PASO = 16, LARGO = FILAS * PASO, SUELO = -50;
  const mod = (a, n) => ((a % n) + n) % n;
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, metalness = 0.2, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({color, metalness, roughness, ...extra});
  const glow = color => new THREE.MeshBasicMaterial({color});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const caja = (p, w, h, d, m, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const tubo = (p, pts, r, m) => put(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), 80, r, 16), m);
  let ANI = 8;
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; return t; };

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
  G.conducirTrineo2 = (r, lt, w) => {
    if (!r.legs) return;
    const enEscena = ST && ST.S.current === KD.scenes.trineo2;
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
  const fija = r => { if (ST && ST.S.current === KD.scenes.trineo2) r.snap(); };
  G.trineoSaludar2 = (r, lt, w) => { r.to(r.armR.sh, 'x', -0.2, w); r.to(r.armR.sh, 'z', 2.35, w); r.to(r.armR.el, 'x', -0.7 + Math.sin(lt * 11) * 0.35, w); r.to(r.head, 'z', 0.15, w); fija(r); };
  G.trineoMirarAbajo2 = (r, lt, w) => { r.to(r.head, 'x', 0.4, w); r.to(r.head, 'y', 0.8, w); fija(r); };
  G.trineoFestejar2 = (r, lt, w) => { [[r.armL, -1], [r.armR, 1]].forEach(([a, s]) => { r.to(a.sh, 'x', -0.2, w); r.to(a.sh, 'z', s * 2.6, w); r.to(a.el, 'x', -0.4 + Math.sin(lt * 10) * 0.25, w); }); fija(r); };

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
      caja(g, 210, 0.1, 2.5, glow(0x3a3550), 0, SUELO + 0.1, PASO / 2);                          // calle transversal
    }
    caja(mundo, 240, 0.1, 800, glow(0x141a30), 0, SUELO - 0.1, 0);
    ST.autos = [];
    for (let i = 0; i < 30; i++) {
      const s = i % 2 ? 1 : -1, a = new THREE.Group(); a.position.set(s * 2.5, SUELO + 0.6, 0); mundo.add(a);
      const color = [0x2a6df4, 0xd6202f, 0xffc107, 0xe8edf5, 0x1d8a4a, 0x7b2fd0][i % 6], pintura = mat(color, 0.5, 0.3, {emissive: color, emissiveIntensity: 0.2});
      const vidrio = mat(0x0c1522, 0.8, 0.1), llanta = mat(0x08080a, 0.1, 0.8), rin = mat(0xd7dbe0, 0.9, 0.2);
      caja(a, 1.8, 0.6, 3.4, pintura); caja(a, 1.6, 0.6, 1.7, vidrio, 0, 0.6, -s * 0.2); caja(a, 1.65, 0.12, 1.5, pintura, 0, 0.95, -s * 0.2); caja(a, 1.5, 0.08, 1.3, glow(0xdfe8ff), 0, 1.04, -s * 0.2);
      a.ruedas = [];
      [-1, 1].forEach(x => { [-1.1, 1.1].forEach(z => { const r = new THREE.Group(); r.position.set(x * 0.92, -0.25, z); a.add(r); a.ruedas.push(r);
          put(r, new THREE.CylinderGeometry(0.42, 0.42, 0.28, 20), llanta).rotation.z = PI / 2; caja(r, 0.3, 0.5, 0.09, rin); caja(r, 0.3, 0.09, 0.5, rin); });
        caja(a, 0.45, 0.2, 0.08, glow(0xfff2c8), x * 0.55, 0.05, s * 1.72); caja(a, 0.45, 0.18, 0.08, glow(0xff2a3a), x * 0.55, 0.05, -s * 1.72); caja(a, 0.25, 0.15, 0.2, pintura, x * 1.0, 0.4, s * 0.65); });
      put(a, new THREE.ConeGeometry(1.5, 7, 20, 1, true), new THREE.MeshBasicMaterial({color: 0xfff2c4, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending}), 0, 0.05, s * 5.2).rotation.x = -s * PI / 2;
      if (i % 6 === 2) caja(a, 0.7, 0.25, 0.35, glow(0xfff2a0), 0, 1.22, -s * 0.2);
      a.scale.setScalar(1.25);
      ST.autos.push({a, z0: i * LARGO / 30, v: s * 9});
    }
  }
  function puntos(p, n, color, size, tex) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const o = new THREE.Points(geo, new THREE.PointsMaterial({color, size, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    o.frustumCulled = false; p.add(o); return o;
  }

  // ---------- Regalos con los servicios ----------
  const TIROS = [3, 10, 17], FINAL = 24;
  const lim = v => Math.max(0, Math.min(1, v)), suave = v => { const k = lim(v); return k * k * (3 - 2 * k); };
  const CAMPOS = [
    {id: 't1', label: 'Laptop: título', value: 'PÁGINAS WEB'}, {id: 's1', label: 'Laptop: texto', value: 'Tu negocio visible las 24 horas'},
    {id: 't2', label: 'Computadora: título', value: 'PÁGINA DE VENTAS'}, {id: 's2', label: 'Computadora: texto', value: 'Vende en línea mientras descansas'},
    {id: 't3', label: 'Celular: título', value: 'TU PROPIA APP'}, {id: 's3', label: 'Celular: texto', value: 'Tu marca en el bolsillo de tus clientes'},
    {id: 'b1', label: 'Laptop: ventajas', value: 'Diseño a tu medida, Se adapta al celular, Contacto directo'},
    {id: 'b2', label: 'Computadora: ventajas', value: 'Catálogo de productos, Carrito de compra, Pagos en línea'},
    {id: 'b3', label: 'Celular: ventajas', value: 'Con tu logo, Notificaciones, Pedidos desde el celular'},
    {id: 'cta', label: 'Botón', value: 'Cotiza con KROM DIGITAL'}];
  const texto = (g, str, x, y, px, color, max) => { g.fillStyle = color; g.font = '900 ' + px + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y, max); };
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const PANTALLAS = [
    () => lienzo(640, 400, g => {                       // sitio web
      rect(g, '#f5f6fa', 0, 0, 640, 400); rect(g, '#0b1230', 0, 0, 640, 56); texto(g, 'TU EMPRESA', 100, 28, 24, '#fff'); texto(g, 'Inicio   Servicios   Contacto', 460, 28, 18, '#cfd6f0');
      rect(g, '#d6202f', 0, 56, 640, 180); texto(g, 'Tu negocio en internet', 320, 120, 42, '#fff', 600); rect(g, '#fff', 240, 165, 160, 44); texto(g, 'Contáctanos', 320, 187, 20, '#d6202f');
      [0, 1, 2].forEach(i => { rect(g, '#fff', 30 + i * 200, 256, 180, 120); rect(g, '#2a6df4', 50 + i * 200, 274, 44, 44); rect(g, '#b8bcc6', 50 + i * 200, 332, 140, 10); rect(g, '#d8dbe2', 50 + i * 200, 352, 100, 10); });
    }),
    () => lienzo(640, 400, g => {                       // tienda en línea
      rect(g, '#fff', 0, 0, 640, 400); rect(g, '#111', 0, 0, 640, 60); texto(g, 'TU TIENDA', 100, 30, 26, '#fff'); texto(g, 'Carrito (3)', 560, 30, 20, '#ffd23b');
      ['#ff6b8a', '#35b8ff', '#ffb02e', '#6bd68a', '#a77bff', '#ff8a3b'].forEach((c, i) => { const x = 24 + (i % 3) * 205, y = 76 + Math.floor(i / 3) * 160;
        rect(g, '#eef0f4', x, y, 185, 148); rect(g, c, x + 50, y + 12, 85, 75); rect(g, '#9aa0ad', x + 30, y + 96, 125, 8); rect(g, '#d6202f', x + 40, y + 112, 105, 28); texto(g, 'Comprar', x + 92, y + 127, 17, '#fff'); });
    }),
    () => lienzo(300, 600, g => {                       // aplicación
      rect(g, '#0d1420', 0, 0, 300, 600); rect(g, '#d6202f', 0, 0, 300, 120); texto(g, 'TU APP', 150, 68, 46, '#fff');
      rect(g, '#1c2740', 20, 140, 260, 110); texto(g, 'Bienvenido', 150, 195, 34, '#fff');
      ['#35d8ff', '#ffd23b', '#6bff8a', '#c06bff', '#ff8a3b', '#ff3b5c'].forEach((c, i) => rect(g, c, 34 + (i % 3) * 86, 280 + Math.floor(i / 3) * 90, 60, 60));
      rect(g, '#fff', 40, 470, 220, 50); texto(g, 'Pedir ahora', 150, 496, 24, '#111'); [60, 150, 240].forEach(x => rect(g, '#6f7690', x - 15, 555, 30, 30));
    })
  ];
  const TAM = [[640, 400], [640, 400], [300, 600]];
  const ANIMA = [
    (g, u) => {                                         // cursor, clic y barra de carga
      rect(g, '#35d8ff', 0, 56, 640 * ((u * 0.45) % 1), 6);
      const k = (u * 0.6) % 1, x = 560 - 240 * suave(k * 1.6), y = 360 - 170 * suave(k * 1.6);
      if (k > 0.65) { g.strokeStyle = '#ffd23b'; g.lineWidth = 5; g.beginPath(); g.arc(320, 187, (k - 0.65) * 160, 0, TAU); g.stroke(); }
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 30); g.lineTo(x + 12, y + 22); g.lineTo(x + 24, y + 22); g.fill();
    },
    (g, u) => {                                         // carrito que sube y aviso de pedido
      const i = Math.floor(u * 1.5) % 6; g.strokeStyle = '#d6202f'; g.lineWidth = 7; g.strokeRect(24 + (i % 3) * 205, 76 + Math.floor(i / 3) * 160, 185, 148);
      rect(g, '#111', 490, 10, 145, 40); texto(g, 'Carrito (' + (1 + Math.floor(u * 1.5)) + ')', 560, 30, 20, '#ffd23b');
      const x = 640 - 290 * suave((u % 2.4) * 2.5); rect(g, '#16a34a', x, 320, 270, 62); texto(g, '¡Nuevo pedido!', x + 135, 351, 28, '#fff');
    },
    (g, u) => {                                         // notificación y botón que late
      const y = -90 + 104 * suave((u % 2.8) * 2.5); rect(g, '#fff', 14, y, 272, 74); texto(g, '🔔 Tu pedido va en camino', 150, y + 37, 20, '#111', 250);
      const a = Math.sin(u * 7) * 5; rect(g, '#d6202f', 40 - a, 470 - a / 2, 220 + 2 * a, 50 + a); texto(g, 'Pedir ahora', 150, 496, 24, '#fff');
    }
  ];
  const ICONOS = [['🌐', '🔎', '✉️', '⚡', '📈'], ['🛒', '💳', '📦', '⭐', '💰'], ['📱', '🔔', '💬', '📍', '❤️']];
  function aparato(k) {
    const g = new THREE.Group(), alu = mat(0xc9ced8, 0.8, 0.3, {emissive: 0x20232a}), negro = mat(0x0c0d12, 0.5, 0.4);
    const base = PANTALLAS[k](), viva = lienzo(...TAM[k], c => c.drawImage(base.image, 0, 0, ...TAM[k])), pantalla = new THREE.MeshBasicMaterial({map: viva});
    g.pintar = u => { const c = viva.image.getContext('2d'); c.drawImage(base.image, 0, 0, ...TAM[k]); ANIMA[k](c, u); viva.needsUpdate = true; };
    const plano = (p, w, h, x, y, z) => { const m = put(p, new THREE.PlaneGeometry(w, h), pantalla, x, y, z); m.rotation.y = PI; return m; };
    if (k === 0) {                                      // laptop que abre su tapa
      caja(g, 9, 0.4, 5.6, alu, 0, 0.2, 0); caja(g, 7.8, 0.05, 2.8, negro, 0, 0.43, 0.6); caja(g, 2.6, 0.05, 1.2, negro, 0, 0.43, -1.8);
      const tapa = new THREE.Group(); tapa.position.set(0, 0.5, 2.8); g.add(tapa);
      caja(tapa, 9, 0.22, 5.6, alu, 0, 0.11, -2.8);
      put(tapa, new THREE.PlaneGeometry(8.5, 5.2), pantalla, 0, -0.02, -2.8).rotation.set(PI / 2, 0, PI);
      tapa.name = 'tapa'; g.tapaLap = tapa;
    } else if (k === 1) {                               // computadora de escritorio
      caja(g, 8.6, 5.5, 0.35, negro, -0.8, 5, 0); plano(g, 8.2, 5.1, -0.8, 5, -0.19);
      caja(g, 0.8, 2, 0.4, alu, -0.8, 1.4, 0.2); caja(g, 3.4, 0.3, 2.2, alu, -0.8, 0.4, 0.2);
      caja(g, 1.7, 4.6, 3, negro, 4.8, 2.5, 0.5); [0, 1, 2].forEach(i => caja(g, 1.1, 0.12, 0.08, glow([0xff3b5c, 0x35d8ff, 0x6bff8a][i]), 4.8, 3.9 - i * 0.5, -1.04));
      caja(g, 6, 0.25, 1.7, alu, -1, 0.4, -2.3); caja(g, 0.9, 0.4, 1.3, alu, 3, 0.45, -2.3);
    } else {                                            // celular
      caja(g, 4.4, 8.6, 0.5, negro, 0, 4.7, 0); plano(g, 4, 8, 0, 4.7, -0.27); caja(g, 1.3, 0.28, 0.06, negro, 0, 8.45, -0.3);
      caja(g, 0.15, 1.2, 0.3, alu, -2.27, 6, 0);
    }
    // detalles extra de cada dispositivo
    const tecla = new THREE.BoxGeometry(0.44, 0.1, 0.34), luzTecla = mat(0x23262f, 0.4, 0.4, {emissive: 0x1a4a66});
    g.giran = [];
    const logo = (x, y, z, e) => { const l = new THREE.Group(); l.position.set(x, y, z); l.rotation.y = PI; g.add(l); put(l, new THREE.CircleGeometry(e, 24), glow(0x050507)); put(l, new THREE.TorusGeometry(e, e * 0.12, 8, 24), glow(KD.config.TIE));
      const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, e * 0.38, 0.02); l.add(kd); };
    if (k === 0) {
      for (let i = 0; i < 52; i++) put(g, tecla, luzTecla, -3.6 + (i % 13) * 0.6, 0.49, -0.4 + Math.floor(i / 13) * 0.65);
      put(g.tapaLap, new THREE.SphereGeometry(0.08, 10, 8), glow(0x35d8ff), 0, -0.02, -5.5);                  // cámara web
      [-1, 1].forEach(x => { for (let i = 0; i < 8; i++) caja(g, 0.08, 0.04, 0.08, negro, x * 4.15, 0.42, -0.4 + i * 0.3); caja(g, 0.06, 0.14, 0.7, negro, x * 4.52, 0.2, 0.5); });
      const taza = mat(0xd6202f, 0.3, 0.4); put(g, new THREE.CylinderGeometry(0.65, 0.55, 1.3, 24), taza, 5.9, 0.65, 0); put(g, new THREE.TorusGeometry(0.38, 0.11, 8, 20), taza, 6.55, 0.7, 0);
    } else if (k === 1) {
      for (let i = 0; i < 33; i++) put(g, tecla, luzTecla, -3.7 + (i % 11) * 0.54, 0.57, -2.75 + Math.floor(i / 11) * 0.44);
      logo(-0.8, 1.6, -0.05, 0.32);
      put(g, new THREE.SphereGeometry(0.09, 10, 8), glow(0x35d8ff), -0.8, 7.66, -0.2);
      put(g, new THREE.SphereGeometry(0.55, 24, 16), alu, 3, 0.55, -2.3).scale.set(0.8, 0.5, 1.2);              // ratón
      [1.3, 2.5].forEach((y, i) => { const v = new THREE.Group(); v.position.set(4.8, y, -1.05); g.add(v); g.giran.push(v);
        put(v, new THREE.TorusGeometry(0.5, 0.06, 8, 32), glow(i ? 0x35d8ff : 0xff3b9d)); [0, 1, 2].forEach(j => { caja(v, 0.9, 0.12, 0.04, alu).rotation.z = j * PI / 3; }); });
      [-6, 6.6].forEach(x => { caja(g, 1.2, 2.4, 1.2, negro, x, 1.2, 0); [0.7, 1.7].forEach(y => put(g, new THREE.TorusGeometry(0.34, 0.08, 8, 24), alu, x, y, -0.62)); });   // bocinas
    } else {
      caja(g, 1.4, 0.12, 0.06, glow(0xffffff), 0, 0.85, -0.3);
      put(g, new THREE.SphereGeometry(0.09, 10, 8), glow(0x35d8ff), 0.45, 8.45, -0.33);
      [5.4, 4.5].forEach(y => caja(g, 0.15, 0.7, 0.3, alu, 2.27, y, 0)); logo(0, 0.55, -0.27, 0.22);
      caja(g, 1.7, 1.9, 0.5, alu, 4.2, 2.6, 0); caja(g, 1.4, 1.6, 0.06, glow(0x0d1420), 4.2, 2.6, -0.28); caja(g, 1.1, 2.4, 0.2, negro, 4.2, 0.9, 0.05); caja(g, 1.1, 1.4, 0.2, negro, 4.2, 4.1, 0.05);   // reloj
      put(g, new THREE.TorusGeometry(0.5, 0.1, 8, 32), glow(0x6bff8a), 4.2, 2.6, -0.34);
      caja(g, 2, 1.1, 1.2, alu, -4.2, 0.55, 0); [-0.45, 0.45].forEach(x => { put(g, new THREE.SphereGeometry(0.32, 16, 12), alu, -4.2 + x, 1.6, 0); caja(g, 0.18, 0.7, 0.18, alu, -4.2 + x, 1.2, 0); });   // audífonos
    }
    return g;
  }
  function regalo(mundo, k, color, brilloTex) {
    const g = new THREE.Group(), caj = new THREE.Group(), papel = mat(color, 0.3, 0.5, {emissive: color, emissiveIntensity: 0.25}), cinta = mat(0xf2c14e, 0.8, 0.3, {emissive: 0x4a3505});
    mundo.add(g); g.add(caj);
    caja(caj, 5, 0.3, 5, papel, 0, 0.15, 0);
    const lados = [0, 1, 2, 3].map(i => {                // cuatro caras que se abren hacia afuera
      const giro = new THREE.Group(); giro.rotation.y = i * PI / 2; caj.add(giro);
      const bisagra = new THREE.Group(); bisagra.position.z = 2.5; giro.add(bisagra);
      caja(bisagra, 5, 5, 0.2, papel, 0, 2.5, 0); caja(bisagra, 0.8, 5.02, 0.24, cinta, 0, 2.5, 0); return bisagra;
    });
    const tapa = new THREE.Group(); caj.add(tapa);
    caja(tapa, 5.4, 0.5, 5.4, papel, 0, 0, 0); caja(tapa, 0.85, 0.54, 5.44, cinta, 0, 0, 0); caja(tapa, 5.44, 0.54, 0.85, cinta, 0, 0, 0);
    [-1, 1].forEach(s => put(tapa, new THREE.TorusGeometry(0.8, 0.22, 8, 20), cinta, s * 0.75, 0.7, 0).rotation.y = s * 0.5);
    const disp = aparato(k); g.add(disp);
    const aro = put(g, new THREE.TorusGeometry(6.5, 0.18, 8, 64), glow(0xffd23b), 0, 0.2, 0); aro.rotation.x = PI / 2;
    const luz = new THREE.PointLight(0xfff0d0, 0, 30); luz.position.set(0, 8, -6); g.add(luz);
    const val = id => String(KD.fields.get(ST.S.sceneName, CAMPOS.find(c => c.id === id)));
    const items = val('b' + (k + 1)).split(',').slice(0, 3);
    const pinta = (c, u) => {
      c.clearRect(0, 0, 1024, 512); rect(c, 'rgba(7,9,20,0.95)', 0, 0, 1024, 512); c.strokeStyle = '#d6202f'; c.lineWidth = 12; c.strokeRect(6, 6, 1012, 500);
      texto(c, val('t' + (k + 1)), 512, 82, 90, '#fff', 960); const sub = val('s' + (k + 1)); texto(c, sub.slice(0, Math.floor(u * 30)), 512, 166, 44, '#cfd6f0', 940);
      items.forEach((it, i) => { if (u > 0.9 + i * 0.45) texto(c, '✔ ' + it.trim(), 512, 234 + i * 58, 40, '#6bff8a', 900); });
      const a = Math.sin(u * 6) * 8; if (val('cta').trim()) rect(c, '#d6202f', 182 - a, 408 - a / 3, 660 + 2 * a, 80); texto(c, val('cta'), 512, 449, 40, '#fff', 620);
    };
    const mapa = lienzo(1024, 512, c => pinta(c, 0));
    const tarjeta = put(mundo, new THREE.PlaneGeometry(11, 5.5), new THREE.MeshBasicMaterial({transparent: true, fog: false, depthTest: false, map: mapa}));
    tarjeta.pintar = u => { pinta(mapa.image.getContext('2d'), u); mapa.needsUpdate = true; };
    tarjeta.renderOrder = 10;
    const confeti = puntos(mundo, 160, color, 0.9, brilloTex), rastro = puntos(mundo, 60, 0xffd86b, 1, brilloTex);
    const iconos = ICONOS[k].map(e => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: lienzo(128, 128, c => texto(c, e, 64, 68, 92, '#fff')), transparent: true, depthWrite: false})); g.add(sp); return sp; });
    const haz = put(g, new THREE.CylinderGeometry(6.4, 4, 11, 48, 1, true), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false}), 0, 5.5, 0);
    const onda = put(g, new THREE.TorusGeometry(1, 0.05, 8, 64), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false}), 0, 0.3, 0); onda.rotation.x = PI / 2;
    return {iconos, haz, onda, caj, g, lados, tapa, disp, aro, luz, tarjeta, confeti, rastro};
  }
  // posición del regalo: en la mano, cayendo y ya en el suelo (se queda con la calle)
  function lugar(k, t) {
    const u = t - TIROS[k], a = vuelo(TIROS[k] + 0.6);
    if (u < 0.6) { const p = vuelo(t); return V(p.x + 1.5, p.y + 2.6 + Math.sin(lim(u / 0.6) * PI / 2) * 1.8, 0.4); }
    const f = lim((u - 0.6) / 1.9);
    return V((a.x + 1.5) * (1 - suave(f)), a.y + 4.4 + (SUELO - a.y - 4.4) * f * f, u < 2.5 ? 0.4 * (1 - f) : -VEL * (u - 2.5));
  }
  function moverRegalos(t, S) {
    ST.regalos.forEach((r, k) => {
      const u = t - TIROS[k], vivo = u >= 0 && u < 7;
      r.g.visible = r.confeti.visible = r.rastro.visible = vivo; r.tarjeta.visible = vivo && u > 3.3;
      if (!vivo) return;
      const p = lugar(k, t), abre = suave((u - 2.7) / 0.7), sale = suave((u - 3) / 0.9);
      r.g.position.copy(p); r.g.scale.setScalar(0.22 + 0.78 * suave((u - 0.6) / 1.5));
      r.caj.rotation.set(u < 2.5 ? u * 5 * (1 - suave((u - 1.6) / 0.9)) : 0, u < 2.5 ? (2.5 - u) * 2 : 0, 0);
      r.lados.forEach(l => { l.rotation.x = abre * PI / 2; });
      r.tapa.position.set(abre * 6, 5.2 + Math.sin(abre * PI) * 7 - abre * 4.8, abre * 3); r.tapa.rotation.z = -abre * 4;
      r.disp.visible = u > 2.7; r.disp.scale.setScalar(0.01 + 0.99 * KD.easeOutBack(lim((u - 2.8) / 0.9)));
      r.disp.position.y = 0.3 + sale * 0.7 + Math.sin(t * 2) * 0.15 * sale;
      if (r.disp.tapaLap) r.disp.tapaLap.rotation.x = 1.75 * suave((u - 3.4) / 1);
      r.aro.visible = u > 2.5; r.aro.scale.setScalar(0.3 + 0.7 * abre + Math.sin(t * 5) * 0.03); r.luz.intensity = 1.4 * abre;
      r.tarjeta.position.set(p.x, p.y + 13.1, p.z); r.tarjeta.quaternion.copy(S.camera.quaternion);
      r.tarjeta.scale.setScalar(Math.max(0.001, KD.easeOutBack(lim((u - 3.4) / 0.6))));
      const paso = Math.floor(u * 15); if (u > 2.7 && paso !== r.paso) { r.paso = paso; r.disp.pintar(u - 3); r.tarjeta.pintar(Math.max(0, u - 3.6)); }
      r.disp.rotation.y = Math.sin((u - 3) * 0.9) * 0.22 * sale;
      r.iconos.forEach((ic, i) => { const a = t * 1.1 + i * TAU / 5, v = KD.easeOutBack(lim((u - 3.5 - i * 0.15) / 0.5));
        ic.visible = u > 3.5 + i * 0.15; ic.position.set(Math.cos(a) * 7, 4.2 + Math.sin(t * 2 + i) * 0.8, Math.sin(a) * 4); ic.scale.setScalar(Math.max(0.001, 1.6 * v)); });
      r.haz.visible = u > 2.8; r.haz.rotation.y = t; r.haz.material.opacity = 0.12 * abre * (0.8 + 0.2 * Math.sin(t * 6));
      const o = (u - 2.5) / 0.9; r.onda.visible = o > 0 && o < 1; r.onda.scale.set(1 + o * 13, 1 + o * 13, 1); r.onda.material.opacity = lim(1 - o);
      r.disp.giran.forEach(v => { v.rotation.z = t * 9; });
      const C = r.confeti.geometry.attributes.position, e = u - 2.7;
      for (let i = 0; i < C.count; i++) {
        const a = i * 2.4, v = 3 + azar(i) * 6;
        if (e < 0 || e > 2) C.setXYZ(i, 0, -999, 0);
        else C.setXYZ(i, p.x + Math.cos(a) * v * e, p.y + 3 + (6 + azar(i + 1) * 10) * e - 7 * e * e, p.z + Math.sin(a) * v * e);
      }
      C.needsUpdate = true;
      const T = r.rastro.geometry.attributes.position;
      for (let i = 0; i < T.count; i++) {
        const q = lugar(k, Math.max(TIROS[k], Math.min(t, TIROS[k] + 2.5) - i * 0.008));
        if (u > 2.6) T.setXYZ(i, 0, -999, 0); else T.setXYZ(i, q.x + (azar(i) - 0.5), q.y + (azar(i + 1) - 0.5), q.z);
      }
      T.needsUpdate = true;
      ST.autos.forEach(o => { if (Math.abs(o.a.position.z - p.z) < 16 && u > 1.8) o.a.visible = false; });
    });
  }
  G.lanzarRegalo2 = (r, lt, w) => {
    const k = lim(lt / 0.7);
    r.to(r.armR.sh, 'x', -3 + 2.2 * suave((k - 0.45) / 0.55), w); r.to(r.armR.sh, 'z', 0.55, w); r.to(r.armR.el, 'x', -0.9 * (1 - k), w);
    r.to(r.head, 'x', 0.35 * k, w); r.to(r.head, 'y', 0.5 * w, w); fija(r);
  };

  // ---------- Cámaras: posición y punto de mira respecto al trineo ----------
  const TOMAS = [
    {t: 0,    n: 'Persecución',   p: [6, 5, -15],    m: [0, 1, 7],    fov: 52},
    {t: 3,    n: 'De frente',     p: [6, 4, 27],     m: [0, 1.5, 6],  fov: 45},
    {t: 6,    n: 'Sentado (perfil)', p: [10, 3.6, 1], m: [0, 2.2, 0.5], fov: 40},
    {t: 7.7,  n: 'Lateral',       p: [28, 3, 7],     m: [0, 1, 6],    fov: 45},
    {t: 9,    n: 'Piloto (cara)', p: [3, 4, 7],      m: [0, 2.6, 0],  fov: 45},
    {t: 11.5, n: 'Desde arriba',  p: [5, 24, -12],   m: [0, -6, 9],   fov: 55},
    {t: 14,   n: 'Primera persona', p: [0, 4.4, 0],  m: [0, 0.5, 16],   fov: 75},
    {t: 16,   n: 'Luna',          p: [46, -2, 6],    m: [0, 3, 6],    fov: 40}
  ];

  KD.scenes.trineo2 = {
    title: 'Trineo 2: regalos KROM',
    duration: DUR,
    background: 0x0b1230,
    fog: [70, 230],
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'mensaje', label: 'Mensaje final', value: 'KROM DIGITAL'}, ...CAMPOS],
    toggles: [{id: 'nieve', label: 'Nieve', value: true}, {id: 'renos', label: 'Renos', value: true}, {id: 'gorro', label: 'Gorro y bufanda', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [
      {at: 0, gesture: 'conducirTrineo2', dur: 100000},
      ...TIROS.map(at => ({at, gesture: 'lanzarRegalo2', dur: 1.2})),
      {at: 1.2, gesture: 'trineoSaludar2', dur: 1.6},
      {at: 24.5, gesture: 'trineoFestejar2', dur: 2.8}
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
        for (let i = 0; i < 260; i++) { const x = azar(i + 1) * 1024, y = azar(i + 2) * 512, r = 3 + azar(i + 3) * azar(i + 4) * 46;
          g.fillStyle = 'rgba(110,125,170,' + (0.12 + azar(i) * 0.25) + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0.3, 2.6); g.stroke(); } });
      put(S.props, new THREE.SphereGeometry(36, 64, 48), new THREE.MeshBasicMaterial({map: crateres, fog: false}), -300, 30, 20);   // luna
      [[110, 0.6, 0x9db4ff], [210, 0.25, 0x6a7cff]].forEach(([tam, op, color]) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({map: brillo, color, opacity: op, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
        h.scale.set(tam, tam, 1); h.position.set(-300, 30, 20); S.props.add(h); });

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
      ST.regalos = [0xc1121f, 0x1d8a4a, 0x2a6df4].map((c, k) => regalo(S.props, k, c, brillo));
      ST.tPrevio = 0;
      ANI = S.renderer.capabilities.getMaxAnisotropy();
      const env = lienzo(512, 256, g => { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#1b2a66'); f.addColorStop(0.5, '#8a7ab8'); f.addColorStop(1, '#0a0c16'); rect(g, f, 0, 0, 512, 256);
        rect(g, '#fff', 60, 50, 90, 40); rect(g, '#ffd58a', 300, 100, 120, 24); rect(g, '#35d8ff', 440, 130, 40, 30); });
      env.mapping = THREE.EquirectangularReflectionMapping;
      [ST.trineo, ...ST.regalos.map(r => r.g)].forEach(gr => gr.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; o.receiveShadow = true; if (o.material.metalness > 0.5) { o.material.envMap = env; o.material.envMapIntensity = 1; } }));
      const sh = L.key.shadow; sh.mapSize.set(2048, 2048); if (sh.map) { sh.map.dispose(); sh.map = null; }
      Object.assign(sh.camera, {left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 60}); sh.camera.updateProjectionMatrix();
      ST.faroles = [-1, 1].map(x => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: brillo, color: 0xffc860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); sp.position.set(x * 1.45, 2.1, 2.3); ST.trineo.add(sp); return sp; });
      ST.texto = KD.textPlane(S.parts('mensaje')); S.props.add(ST.texto);
    },

    update(t, S) {
      if (!ST) return;
      ponerTrineo(t);
      const d = VEL * t, p = vuelo(t);
      ST.filas.forEach((g, i) => { g.position.z = mod(i * PASO - d + 144, LARGO) - 144; });
      ST.autos.forEach(o => { o.a.position.z = mod(o.z0 - d + o.v * t + 144, LARGO) - 144; o.a.ruedas.forEach(r => { r.rotation.x = Math.sign(o.v) * t * 14; }); });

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
      ST.autos.forEach(o => { o.a.visible = true; });
      moverRegalos(t, S);
      TIROS.forEach(T => { [[0.5, 'whoosh'], [2.5, 'thump']].forEach(([dt, son]) => { if (ST.tPrevio < T + dt && t >= T + dt && KD.audio && KD.audio.sfx) KD.audio.sfx(son); }); });
      ST.tPrevio = t;
      ST.faroles.forEach((f, i) => f.scale.setScalar(1.7 + Math.sin(t * 13 + i * 2) * 0.2));
      ST.texto.visible = String(KD.fields.get(S.sceneName, KD.scenes.trineo2.fields[0])).trim() !== '';   // sin texto no hay recuadro
      ST.texto.position.set(p.x, p.y + 8, 0); ST.texto.quaternion.copy(S.camera.quaternion);
      ST.texto.scale.setScalar(Math.max(0.001, KD.easeOutBack(t < TIROS[0] ? lim(t - 0.6) : lim(t - FINAL))));
    },

    camera(t, cam, S) {
      if (!ST) return;
      const sel = S.opt('camara') || 'auto', p = vuelo(t);
      const fija3 = (pos, mira, fov) => { cam.up.set(0, 1, 0); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(pos); cam.lookAt(mira); };
      const toma = c => fija3(V(p.x + c.p[0], p.y + c.p[1], c.p[2]), V(p.x + c.m[0], p.y + c.m[1], c.m[2]), c.fov);
      S.rig.head.visible = true;
      if (sel !== 'auto') { const c = TOMAS[+sel]; toma(c); S.rig.head.visible = c.n !== 'Primera persona'; return; }
      const k = TIROS.findIndex(T => t >= T && t < T + 7);
      if (k < 0) return toma(t >= FINAL ? TOMAS[1] : TOMAS[t < 1.3 ? 0 : 2]);
      const u = t - TIROS[k];
      if (u < 1.1) return toma({p: [11, 5, 11], m: [0, 2.5, 1], fov: 48});
      const q = lugar(k, t), a = suave((u - 1.8) / 1.4);
      const golpe = u > 2.5 ? Math.exp(-(u - 2.5) * 7) * Math.sin(u * 60) * 0.5 : 0, acerca = suave((u - 4.5) / 2.5) * 1.5;
      fija3(V(q.x + Math.sin((u - 3) * 0.6) * 3 * a, q.y + 6 + 4 * a + golpe, q.z - 14 - 9 * a + acerca), V(q.x, q.y + 6.3 * a, q.z), 50);
    }
  };
})();