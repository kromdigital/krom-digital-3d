// ESCENA: "Backrooms" — KD camina perdido, las luces fallan, algo lo persigue y escapa por la puerta de KROM DIGITAL.
// Instalar: js/scenes/backrooms.js y en index.html: <script src="js/scenes/backrooms.js"></script>
(function () {
  const PI = Math.PI, DUR = 30, INTRO = 4, PUERTA = 88;
  const lim = v => Math.max(0, Math.min(1, v)), suave = (a, b, x) => { const k = lim((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.9, metalness: 0, ...extra});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const caja = (p, w, h, d, m, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const repetir = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  let ST = null;
  const pulso = (s, a, b) => Math.sin(lim((s - a) / (b - a)) * PI);                         // 0 → 1 → 0
  const altura = t => t < 1.1 ? 11 * (1 - Math.pow(t / 1.1, 2)) : 0;                        // caída desde el techo

  // ---------- Recorrido: camina, se detiene, corre y sale ----------
  const TRAMOS = [[0, 8, 3], [13.5, 19.5, 9], [19.5, 21.5, 3], [23, 26, 2.6]];
  const zKD = t => TRAMOS.reduce((z, [a, b, v]) => z + v * Math.max(0, Math.min(t, b) - a), 0);
  const velocidad = t => (TRAMOS.find(([a, b]) => t >= a && t < b) || [0, 0, 0])[2];
  const giro = t => PI * (suave(11.3, 11.9, t) - suave(13, 13.5, t));                       // voltea a ver atrás
  const luz = t => {                                                                        // parpadeo y apagón
    if (t > 10.8 && t < 11.25) return 0.03;
    if (t > 8 && t < 19.5) return azar(Math.floor(t * 14)) > 0.8 ? 0.3 : 1;
    return azar(Math.floor(t * 8)) > 0.97 ? 0.6 : 1;
  };

  KD.gestures.backroomsKD = (r, t, w) => {
    if (!r.legs) return;
    const s = t - INTRO, v = velocidad(s), corre = v > 5, z = zKD(s), f = z * (corre ? 0.95 : 1.5), a = v ? (corre ? 1.3 : 0.8) : 0;
    const enEscena = ST && ST.S.current === KD.scenes.backrooms;
    if (enEscena) w = 1;                               // pose completa: no depende de la duración del gesto
    const piernas = [[r.legs.L, 0], [r.legs.R, PI]], brazos = [[r.armL, PI, -1], [r.armR, 0, 1]];
    piernas.forEach(([p, d]) => { r.to(p.hip, 'x', -Math.sin(f + d) * a, w); r.to(p.knee, 'x', Math.max(0, Math.cos(f + d)) * a * 1.5, w); });
    brazos.forEach(([b, d, q]) => { r.to(b.sh, 'x', -Math.sin(f + d) * a * 1.2, w); r.to(b.sh, 'z', q * (corre ? 0.3 + 0.15 * Math.sin(f * 2) : 0.12), w); r.to(b.el, 'x', corre ? -1.6 : -0.25, w); });
    let cabezaY = s > 8 && s < 10.8 ? Math.sin((s - 8) * 2.4) * 1.1 : Math.sin(t * 0.8) * 0.2, cabezaX = corre ? -0.2 : 0, inclina = corre ? 0.22 : 0, lado = corre ? Math.sin(f) * 0.07 : 0, y = 0, yaw = giro(s);
    cabezaY += 2 * pulso(s, 14.4, 15.4) - 2 * pulso(s, 16.9, 17.6);                          // mira atrás mientras corre
    const tropiezo = pulso(s, 15.6, 16.5); inclina += 0.75 * tropiezo; cabezaX -= 0.4 * tropiezo;
    brazos.forEach(([b, d, q]) => { r.to(b.sh, 'x', -2.2 + Math.sin(t * 22 + d) * 0.7, w * tropiezo); r.to(b.sh, 'z', q * 1.2, w * tropiezo); });
    const salto = pulso(s, 17.65, 18.4); y += 2.3 * salto;                                   // brinca la caja
    piernas.forEach(([p], i) => { r.to(p.hip, 'x', i ? -1.6 : -0.9, w * salto); r.to(p.knee, 'x', 1.9, w * salto); });
    inclina -= 0.35 * pulso(s, 19.3, 20.1);                                                  // frena derrapando
    if (s > 19.6 && s < 21.5) { inclina += 0.3; cabezaX = 0.15 + Math.sin(t * 9) * 0.12; brazos.forEach(([b]) => { r.to(b.sh, 'x', -0.55, w); r.to(b.el, 'x', -0.4, w); }); }   // jadea
    if (s > 12.1 && s < 13) brazos.forEach(([b]) => { r.to(b.sh, 'x', -1.1, w); r.to(b.el, 'x', -2, w); });   // susto
    if (t < INTRO) {                                                                         // cae, se estrella, se levanta y se sacude
      const cae = lim(t / 1.1), sube = suave(2.3, 3.4, t), tirado = t < 1.1 ? cae : 1 - sube;
      y = altura(t) + 0.55 * tirado; inclina = (PI / 2) * tirado + (t < 1.1 ? Math.sin(cae * PI) * -0.9 : 0);
      lado = Math.sin(cae * PI) * 0.5 * (t < 1.1 ? 1 : 0);
      brazos.forEach(([b, d, q]) => { if (t < 1.1) { r.to(b.sh, 'x', -1.5 + Math.sin(t * 24 + d) * 1.3, w); r.to(b.sh, 'z', q * 1.8, w); }
        else if (t < 3.4) { r.to(b.sh, 'x', -2.6 + 2.6 * sube, w); r.to(b.sh, 'z', q * 0.7 * (1 - sube), w); } });
      piernas.forEach(([p, d]) => { r.to(p.hip, 'x', t < 1.1 ? Math.sin(t * 20 + d) * 0.9 : -1.5 * pulso(t, 2.3, 3.5), w); r.to(p.knee, 'x', t < 1.1 ? 0.8 : 1.9 * pulso(t, 2.3, 3.5), w); });
      cabezaY = Math.sin(t * 28) * 0.6 * pulso(t, 3.3, 4); cabezaX = -0.45 * tirado;
    }
    r.to(r.head, 'y', cabezaY, w); r.to(r.head, 'x', cabezaX, w); r.to(r.root, 'x', inclina, w); r.to(r.root, 'z', lado, w);
    r.to(r.tie, 'x', corre ? -0.7 + Math.sin(t * 19) * 0.2 : -0.05, w); r.to(r.tie, 'z', corre ? Math.sin(t * 13) * 0.4 : 0, w);
    if (!enEscena) return;
    Object.assign(r.base, {x: 0, y, z, yaw, scale: 1});
    r.bob = Math.abs(Math.sin(f)) * a * 0.3; r.snap();
  };

  function detalles(mundo) {
    const negro = mat(0x0b0a07), metal = mat(0x8a8e96, {metalness: 0.6, roughness: 0.45}), madera = mat(0x6b4a2b), amarillo = mat(0xf2c200);
    put(mundo, new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({color: 0x000000}), 0, 7.9, 0).rotation.x = PI / 2;   // hueco del techo
    ST.escombros = [];
    for (let i = 0; i < 16; i++) ST.escombros.push(caja(mundo, 0.4 + azar(i) * 0.9, 0.12, 0.4 + azar(i + 1) * 0.8, mat(0xcfc59a), 0, 8, 0));
    for (let i = 0; i < 9; i++) { const c = put(mundo, new THREE.CylinderGeometry(0.035, 0.035, 0.8 + azar(i) * 1.6, 6), i % 2 ? negro : mat(0xb3121f), Math.cos(i * 2.4) * 2, 7.4, Math.sin(i * 2.4) * 2); c.rotation.z = (azar(i + 4) - 0.5); }
    [-1, 1].forEach(q => [3.2, 5.9].forEach((h, j) => put(mundo, new THREE.CylinderGeometry(0.14 - j * 0.05, 0.14 - j * 0.05, 130, 10), metal, q * (26.4 - j * 0.3), h + 1, 40).rotation.x = PI / 2));   // tuberías
    for (let z = -12; z < 90; z += 18) { caja(mundo, 2.2, 0.08, 2.2, metal, 7, 7.95, z); for (let i = 0; i < 6; i++) caja(mundo, 1.9, 0.1, 0.1, negro, 7, 7.92, z - 0.75 + i * 0.3); }   // rejillas
    ST.colgantes = [18, 46, 74].map((z, i) => { const g = new THREE.Group(); g.position.set(i % 2 ? 3.5 : -3.5, 8, z); mundo.add(g); caja(g, 0.05, 1.6, 0.05, negro, 0, -0.8, 0); caja(g, 2, 0.12, 0.9, ST.panel, 0.4, -1.7, 0).rotation.z = 0.35; return g; });
    for (let i = 0; i < 12; i++) { const q = i % 2 ? 1 : -1, z = -6 + i * 7.6;                // puertas falsas y archiveros
      if (i % 3 === 0) { caja(mundo, 0.2, 5.6, 3, madera, q * 6.65, 2.8, z); put(mundo, new THREE.SphereGeometry(0.14, 10, 8), metal, q * 6.45, 2.8, z + 1); }
      else if (i % 3 === 1) { caja(mundo, 1.1, 2.6, 1.3, metal, q * 6, 1.3, z); [0.6, 1.4, 2.2].forEach(h => caja(mundo, 0.06, 0.08, 0.5, negro, q * 5.42, h, z)); }
      else { put(mundo, new THREE.ConeGeometry(0.55, 1.4, 4), amarillo, q * 4.9, 0.7, z); const ch = put(mundo, new THREE.CircleGeometry(1.3, 24), new THREE.MeshStandardMaterial({color: 0x3a3418, metalness: 0.7, roughness: 0.12, transparent: true, opacity: 0.75}), q * 3.6, 0.03, z + 1); ch.rotation.x = -PI / 2; ch.scale.y = 1.6; } }
    const pinta = (txt, color) => new THREE.MeshBasicMaterial({transparent: true, map: lienzo(256, 96, g => { g.fillStyle = color; g.font = 'italic 700 34px cursive'; g.textAlign = 'center'; g.fillText(txt, 128, 58, 240); })});
    [['NO MIRES ATRÁS', 8], ['¿DÓNDE ESTOY?', 27], ['CORRE', 42], ['SIGUE LA LUZ', 66], ['YA CASI', 80]].forEach(([txt, z], i) => { const q = i % 2 ? -1 : 1; caja(mundo, 0.5, 8, 6, mat(0xc4ae52), q * 7.1, 4, z); put(mundo, new THREE.PlaneGeometry(5, 1.9), pinta(txt, '#4a1014'), q * 6.82, 3.6, z).rotation.y = -q * PI / 2; });
    for (let i = 0; i < 26; i++) { const p = put(mundo, new THREE.CircleGeometry(0.3, 12), new THREE.MeshBasicMaterial({color: 0x241c08, transparent: true, opacity: 0.45, depthWrite: false}), (i % 2 ? 0.6 : -0.6) + 3, 0.035, 20 + i * 1.7); p.rotation.x = -PI / 2; p.scale.y = 1.7; }   // huellas
    const nieve = document.createElement('canvas'); nieve.width = 64; nieve.height = 48; ST.ruido = nieve; ST.tele = new THREE.CanvasTexture(nieve);
    [[-5.2, 6], [5.2, 31], [-5.2, 56], [5.2, 77]].forEach(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = x < 0 ? PI * 0.75 : -PI * 0.75; mundo.add(g);
      caja(g, 1.6, 0.9, 1.2, madera, 0, 0.45, 0); caja(g, 1.5, 1.2, 1, negro, 0, 1.5, 0); put(g, new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({map: ST.tele}), 0, 1.5, 0.51); [-0.3, 0.3].forEach(q => caja(g, 0.03, 0.9, 0.03, metal, q, 2.5, 0).rotation.z = -q); });
    const obst = zKD(18);                                                                     // cajas tiradas que hay que brincar
    for (let i = 0; i < 5; i++) caja(mundo, 1.2, 0.9, 1, mat(0x9a7440), -2.4 + i * 1.2, 0.45, obst).rotation.y = (azar(i) - 0.5) * 0.7;
  }

  function puntos(p, n, color, size, op) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const o = new THREE.Points(geo, new THREE.PointsMaterial({color, size, transparent: true, opacity: op, depthWrite: false})); o.frustumCulled = false; p.add(o); return o;
  }

  // ---------- El lugar ----------
  function construir(mundo) {
    const papel = () => lienzo(256, 256, g => {
      g.fillStyle = '#c9b458'; g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) { g.fillStyle = '#bba64c'; g.fillRect(x, 0, 5, 256); for (let y = (x % 32 ? 8 : 0); y < 256; y += 24) { g.strokeStyle = '#a8933f'; g.beginPath(); g.moveTo(x + 7, y); g.lineTo(x + 11, y + 6); g.lineTo(x + 15, y); g.stroke(); } }
      for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(80,60,10,' + azar(i) * 0.12 + ')'; g.fillRect(azar(i + 1) * 256, azar(i + 2) * 256, 2, 2); }
      const f = g.createLinearGradient(0, 180, 0, 256); f.addColorStop(0, 'rgba(70,50,10,0)'); f.addColorStop(1, 'rgba(70,50,10,0.35)'); g.fillStyle = f; g.fillRect(0, 180, 256, 76);
    });
    const alfombra = repetir(lienzo(256, 256, g => {
      g.fillStyle = '#8d7a3c'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6000; i++) { g.fillStyle = azar(i) > 0.5 ? 'rgba(60,45,10,0.35)' : 'rgba(200,180,100,0.25)'; g.fillRect(azar(i + 1) * 256, azar(i + 2) * 256, 1.5, 1.5); }
    }), 20, 40);
    const techo = repetir(lienzo(128, 128, g => { g.fillStyle = '#cfc59a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#6f6840'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
      for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(80,70,40,0.3)'; g.fillRect(azar(i) * 128, azar(i + 9) * 128, 1.5, 1.5); } }), 30, 60);
    put(mundo, new THREE.PlaneGeometry(120, 240), mat(0xffffff, {map: alfombra}), 0, 0, 60).rotation.x = -PI / 2;
    put(mundo, new THREE.PlaneGeometry(120, 240), mat(0xffffff, {map: techo}), 0, 8, 60).rotation.x = PI / 2;
    const pared = mat(0xffffff, {map: repetir(papel(), 2, 1.6)}), zocalo = mat(0x5a4a1c);
    const muro = (x, z, w, d) => { caja(mundo, w, 8, d, pared, x, 4, z); caja(mundo, w + 0.15, 0.45, d + 0.15, zocalo, x, 0.22, z); };
    for (let i = 0; i < 24; i++) {
      const z = -25 + i * 5;
      [-1, 1].forEach((s, j) => {
        const n = i * 2 + j;
        if (azar(n) > 0.3) muro(s * 7, z, 0.6, azar(n + 1) > 0.5 ? 5 : 2.5);                  // pasillo con huecos
        if (azar(n + 2) > 0.5) muro(s * (13 + azar(n + 3) * 8), z, 7, 0.6); else muro(s * (12 + azar(n + 4) * 10), z, 1.4, 1.4);
        muro(s * 27, z, 0.6, 5);
      });
    }
    const panel = new THREE.MeshBasicMaterial({color: 0xfff8d8}); ST.panel = panel;
    for (let z = -20; z <= 100; z += 9) [-14, 0, 14].forEach(x => { caja(mundo, 3.4, 0.08, 1.8, panel, x, 7.96, z); caja(mundo, 3.7, 0.06, 2.1, zocalo, x, 7.99, z); });
    // detalles: papeles, cajas, sillas, contactos, cables y flechas
    const hoja = mat(0xf2efe0), carton = mat(0x9a7440);
    for (let i = 0; i < 70; i++) { const p = put(mundo, new THREE.PlaneGeometry(0.7, 0.95), hoja, (azar(i) - 0.5) * 12, 0.02 + i * 0.0002, -10 + azar(i + 1) * 95); p.rotation.set(-PI / 2, 0, azar(i + 2) * 6); }
    for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, z = i * 9.5; caja(mundo, 1.4, 1.2, 1.4, carton, s * 5.6, 0.6, z).rotation.y = azar(i); caja(mundo, 1, 0.9, 1, carton, s * 5.6, 1.65, z).rotation.y = azar(i + 5);
      caja(mundo, 0.06, 0.5, 0.35, hoja, s * 6.68, 1.3, z + 4);
      const cable = put(mundo, new THREE.CylinderGeometry(0.04, 0.04, 2 + azar(i) * 2, 6), mat(0x111111), -s * 4.6, 7, z + 2); cable.rotation.z = azar(i + 3) * 0.4; }
    [[22, -1], [58, 1]].forEach(([z, s]) => { const g = new THREE.Group(); g.position.set(s * 4.8, 0, z); g.rotation.set(0, z, s * 1.4); g.position.y = 0.8; mundo.add(g);
      caja(g, 1.3, 0.15, 1.3, mat(0x4a4f5c), 0, 0, 0); caja(g, 1.3, 1.4, 0.15, mat(0x4a4f5c), 0, 0.7, -0.6); [-0.5, 0.5].forEach(x => [-0.5, 0.5].forEach(q => caja(g, 0.12, 1.2, 0.12, mat(0x22242a), x, -0.6, q))); });
    const flecha = new THREE.MeshBasicMaterial({transparent: true, map: lienzo(256, 128, g => { g.fillStyle = '#7a1620'; g.font = '900 46px Arial'; g.textAlign = 'center'; g.fillText('SALIDA ➜', 128, 75); })});
    [14, 34, 54, 72].forEach((z, i) => { const s = i % 2 ? 1 : -1; caja(mundo, 0.6, 8, 6, pared, s * 7, 4, z); put(mundo, new THREE.PlaneGeometry(4.5, 2.25), flecha, s * 6.68, 4.4, z).rotation.y = -s * PI / 2; });
    // pared final con puerta
    [-1, 1].forEach(s => muro(s * 8.5, PUERTA, 12, 0.8)); caja(mundo, 5, 1.5, 0.8, pared, 0, 7.25, PUERTA);
    put(mundo, new THREE.PlaneGeometry(5, 6.5), new THREE.MeshBasicMaterial({color: 0xffffff, fog: false, side: THREE.DoubleSide}), 0, 3.25, PUERTA + 4);
    const bisagra = new THREE.Group(); bisagra.position.set(-2.5, 0, PUERTA); mundo.add(bisagra); ST.puerta = bisagra;
    caja(bisagra, 5, 6.5, 0.3, mat(0xb3121f, {roughness: 0.4}), 2.5, 3.25, 0); put(bisagra, new THREE.SphereGeometry(0.22, 16, 12), mat(0xe3b341, {metalness: 0.8, roughness: 0.3}), 4.4, 3.1, -0.35);
  }

  const hueco = t => ST && 20 - 9 * suave(13.5, 19.5, t);                                  // distancia entre KD y su copia
  function criatura() {                                   // copia deforme de KD: rostro duplicado y extremidades mal puestas
    const g = new THREE.Group(), c = KD.buildCharacter(); g.add(c.root);
    c.root.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(0xb7b08a)); o.castShadow = true; } });   // tono enfermizo
    const h = c.head, doble = h.clone(), triple = h.children[h.children.length - 1].clone();
    doble.position.set(0.95, 0.45, -0.12); doble.rotation.set(0, 0.35, -0.6); doble.scale.set(0.85, 0.85, 1); h.add(doble);          // segundo rostro fundido con el primero
    const extra = new THREE.Group(); extra.position.set(-0.3, -0.42, 0.04); extra.rotation.z = 0.5; extra.scale.setScalar(0.65); extra.add(triple); h.add(extra);   // letras repetidas
    h.position.set(-0.15, 4.35, 0.15);
    const cuello = put(c.root, new THREE.CylinderGeometry(0.16, 0.26, 0.9, 10), mat(0xb7b08a), -0.08, 3.1, 0); cuello.rotation.z = 0.15;
    c.armR.sh.scale.set(0.8, 1.75, 0.8); c.armL.sh.scale.set(1.15, 0.75, 1.15); c.legs.L.hip.scale.y = 1.12; c.tie.scale.y = 1.9;
    g.scale.setScalar(1.12); g.userData = {}; g.kd = c; g.doble = doble;
    return g;
  }
  function moverCriatura(g, t, s, z) {                    // movimiento a tirones, como un video dañado
    const q = Math.floor(t * 11), c = g.kd, f = q * 1.9, corre = s > 13.5, salto = azar(q + 3) > 0.88;
    const tic = n => (azar(q * 7 + n) - 0.5);
    g.position.set(tic(1) * (salto ? 1.6 : 0.25), corre ? Math.abs(Math.sin(f)) * 0.35 : 0, z + (salto ? tic(2) * 1.5 : 0));
    c.root.rotation.set(corre ? 0.3 + tic(3) * 0.3 : tic(3) * 0.1, tic(4) * 0.4, Math.sin(f * 0.5) * 0.18);
    c.head.rotation.set(tic(5) * 0.7, tic(6) * (salto ? 4 : 0.8), 0.35 + tic(7) * 0.9);
    g.doble.rotation.z = -0.6 + Math.sin(t * 17) * 0.3 + tic(8) * 0.5;
    const a = corre ? 1.1 : 0.15;
    c.legs.L.hip.rotation.x = Math.sin(f) * a; c.legs.R.hip.rotation.x = -Math.sin(f * 1.4) * a;
    c.legs.L.knee.rotation.x = Math.max(0, Math.cos(f)) * a * 1.4; c.legs.R.knee.rotation.x = -Math.max(0, Math.sin(f)) * a * 0.9;   // una rodilla se dobla al revés
    c.armR.sh.rotation.set(corre ? -1.3 + Math.sin(f * 1.3) : tic(9) * 0.3, 0, 0.35 + tic(10) * 0.4); c.armR.el.rotation.x = -0.3 + tic(11);
    c.armL.sh.rotation.set(corre ? -2.4 + tic(12) : -0.2, 0, -1.2 - Math.sin(f) * 0.6); c.armL.el.rotation.x = -1.8 + tic(13) * 1.5;
    c.tie.rotation.z = Math.sin(t * 9) * 0.5;
  }

  // ---------- Sonidos generados (sin archivos) ----------
  let AC = null;
  // la salida del mezclador de audio.js es la que se graba en el video; sin ella, solo bocinas
  const mezclador = () => KD.audio && KD.audio.salida ? KD.audio.salida() : null;
  const salida = c => { const m = mezclador(); return m && m.ctx === c ? m.bus : c.destination; };
  const audio = () => { const m = mezclador(); const c = (m && m.ctx) || AC || (AC = new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume(); return c; };
  function tono(c, tipo, f0, f1, dur, vol, subida = 0.01) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + subida); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(salida(c)); o.start(t); o.stop(t + dur);
  }
  function ruido(c, dur, corte, vol) {                     // estruendo de escombros
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = b; f.type = 'lowpass'; f.frequency.value = corte; g.gain.value = vol; n.connect(f).connect(g).connect(salida(c)); n.start();
  }
  const sonidoCaida = () => { const c = audio(); tono(c, 'sine', 1400, 180, 1.1, 0.25, 0.7); ruido(c, 0.5, 2500, 0.35); };              // techo que se rompe y silbido
  const sonidoGolpe = () => { const c = audio(); tono(c, 'sine', 130, 30, 0.6, 0.9); tono(c, 'triangle', 80, 35, 0.35, 0.5); ruido(c, 0.8, 900, 0.8); };

  function grito(dur = 1.4, vol = 0.35) {                  // chillido del monstruo: voces desafinadas, temblor y distorsión
    const c = audio(), t = c.currentTime, sal = c.createGain(), dist = c.createWaveShaper(), curva = new Float32Array(256);
    for (let i = 0; i < 256; i++) curva[i] = Math.tanh((i / 128 - 1) * 6);
    dist.curve = curva; dist.connect(sal).connect(salida(c));
    sal.gain.setValueAtTime(0.001, t); sal.gain.exponentialRampToValueAtTime(vol, t + 0.08); sal.gain.setValueAtTime(vol, t + dur * 0.6); sal.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const vib = c.createOscillator(), prof = c.createGain(); vib.frequency.value = 27; prof.gain.value = 90; vib.connect(prof); vib.start(t); vib.stop(t + dur);
    [520, 557, 783].forEach(f => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; g.gain.value = 0.3;
      o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f * 1.8, t + dur * 0.25); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + dur);
      prof.connect(o.frequency); o.connect(g).connect(dist); o.start(t); o.stop(t + dur); });
    ruido(c, dur, 3500, vol * 0.6);
  }
  const pisada = (vol, corte) => { const c = audio(); ruido(c, 0.12, corte, vol); tono(c, 'sine', 95, 45, 0.11, vol * 0.6); };
  function latidoPersecucion(n) {                          // pulso grave y notas tensas que van subiendo
    const c = audio(), f = [55, 55, 58.3, 55][n % 4] * (1 + Math.floor(n / 8) * 0.06);
    tono(c, 'sawtooth', f, f * 0.98, 0.2, 0.16);
    if (n % 2 === 0) tono(c, 'sine', 70, 35, 0.18, 0.55);                                      // corazón
    if (n % 4 === 2) { tono(c, 'square', f * 12, f * 12.2, 0.16, 0.04); tono(c, 'square', f * 12.7, f * 12.9, 0.16, 0.04); }
  }
  function sonidosVivos(s, previo) {
    const dt = s - previo; if (dt <= 0 || dt > 0.5) return;                                  // solo mientras se reproduce
    const cruza = a => previo < a && s >= a, cada = (seg, ini, fin) => s >= ini && s < fin && Math.floor((s - ini) / seg) !== Math.floor((previo - ini) / seg);
    const v = velocidad(s), k = v > 5 ? 0.95 : 1.5, paso = x => Math.floor(zKD(x) * k / PI);
    if (v && paso(s) !== paso(previo)) pisada(v > 5 ? 0.5 : 0.28, 700);                      // pisadas de KD
    if (ST.S.on('criatura')) {
      if (cada(0.34, 13.5, 21.3)) pisada(0.3 + 0.3 * suave(13.5, 19.5, s), 300);              // pisadas del monstruo, cada vez más cerca
      if (cruza(12.15)) grito(1.3, 0.4);
      if (cruza(16.6)) grito(0.9, 0.28);
      if (cruza(20.6)) grito(1.6, 0.45);
    }
    const i = Math.floor((s - 13.5) / 0.22);
    if (cada(0.22, 13.5, 21.5)) latidoPersecucion(i);
  }

  let ZUM = null;                                          // zumbido de las lámparas fluorescentes
  function zumbido(nivel) {
    const c = audio(), ahora = c.currentTime;
    if (!ZUM) {
      const sal = c.createGain(); sal.gain.value = 0; sal.connect(salida(c));
      const voz = (tipo, f, vol, filtro, corte) => { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = f; g.gain.value = vol;
        if (filtro) { const q = c.createBiquadFilter(); q.type = filtro; q.frequency.value = corte; q.Q.value = 2; o.connect(q).connect(g); } else o.connect(g);
        g.connect(sal); o.start(); };
      voz('sine', 60, 0.5); voz('sine', 120, 0.45); voz('sine', 240.7, 0.12);                  // transformador
      voz('sawtooth', 120, 0.22, 'bandpass', 2100); voz('square', 119.3, 0.05, 'highpass', 4500);   // chisporroteo agudo
      ZUM = sal.gain;
    }
    ZUM.cancelScheduledValues(ahora);
    ZUM.setTargetAtTime(nivel, ahora, 0.02);
    ZUM.setTargetAtTime(0, ahora + 0.25, 0.06);             // si se pausa o se cambia de escena, se apaga solo
  }

  // ---------- Laptops y celulares atravesando las paredes ----------
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const txt = (g, s, x, y, px, c = '#fff') => { g.fillStyle = c; g.font = '900 ' + px + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const INTERFAZ = [
    {w: 320, h: 200, f: (g, t) => {                        // página web con scroll, cursor y clic
      rect(g, '#f5f6fa', 0, 0, 320, 200); const y = 30 - (t * 30) % 90;
      for (let i = 0; i < 4; i++) { rect(g, '#d6202f', 16, y + i * 90, 288, 46); txt(g, 'KROM DIGITAL', 160, y + i * 90 + 23, 20); [0, 1, 2].forEach(j => rect(g, '#c9cdd8', 16 + j * 100, y + i * 90 + 54, 88, 26)); }
      rect(g, '#0b1230', 0, 0, 320, 30); txt(g, 'PÁGINAS WEB', 160, 16, 16); rect(g, '#35d8ff', 0, 30, 320 * ((t * 0.4) % 1), 4);
      const x = 160 + Math.sin(t * 2) * 90, cy = 120 + Math.cos(t * 3) * 40; g.fillStyle = '#111'; g.beginPath(); g.moveTo(x, cy); g.lineTo(x + 3, cy + 18); g.lineTo(x + 14, cy + 12); g.fill();
    }},
    {w: 320, h: 200, f: (g, t) => {                        // panel de ventas: barras que crecen y avisos
      rect(g, '#0d1420', 0, 0, 320, 200); txt(g, 'PÁGINA DE VENTAS', 160, 18, 17);
      for (let i = 0; i < 8; i++) { const h = 30 + 90 * Math.abs(Math.sin(t * 1.4 + i * 0.7)); rect(g, i % 2 ? '#6bff8a' : '#35d8ff', 20 + i * 36, 176 - h, 24, h); }
      if (t % 2 < 1.2) { rect(g, '#16a34a', 150, 36, 160, 32); txt(g, '¡Nuevo pedido!', 230, 52, 15); }
    }},
    {w: 160, h: 320, f: (g, t) => {                        // app: iconos, notificación y botón
      rect(g, '#10172a', 0, 0, 160, 320); rect(g, '#d6202f', 0, 0, 160, 58); txt(g, 'TU APP', 80, 32, 22);
      ['#35d8ff', '#ffd23b', '#6bff8a', '#c06bff', '#ff8a3b', '#ff3b5c'].forEach((c, i) => { const a = Math.sin(t * 6 + i) * 3; rect(g, c, 22 + (i % 2) * 70 - a / 2, 80 + Math.floor(i / 2) * 58 - a / 2, 46 + a, 46 + a); });
      const y = -50 + 112 * Math.min(1, (t % 3) * 2.5); rect(g, '#fff', 8, y - 40, 144, 38); txt(g, 'Pedido en camino', 80, y - 21, 13, '#111');
      rect(g, '#fff', 20, 268, 120, 32); txt(g, 'Pedir ahora', 80, 285, 15, '#111');
    }}
  ];
  function incrustados(mundo) {
    const negro = mat(0x101116, {roughness: 0.4, metalness: 0.5}), alu = mat(0xc9ced8, {roughness: 0.35, metalness: 0.7});
    const pared = mat(0xc4ae52), grieta = new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, map: lienzo(256, 256, g => {
      g.strokeStyle = 'rgba(30,20,0,0.75)';
      for (let i = 0; i < 16; i++) { let x = 128, y = 128, a = i * PI / 8; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (azar(i * 9 + k) - 0.5) * 1.2; x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); }
    })});
    ST.pantallas = INTERFAZ.map(d => { let g2; const tex = lienzo(d.w, d.h, g => { g2 = g; d.f(g, 0); }); return {tex, g: g2, f: d.f, mat: new THREE.MeshBasicMaterial({map: tex})}; });
    ST.clavados = [2, 11, 20, 32, 37, 50, 60, 72, 75, 84].map((z, i) => {
      const lado = i % 2 ? -1 : 1, tipo = i % 3, y = 3.2 + azar(i) * 2;
      caja(mundo, 0.5, 8, 4.4, pared, lado * 7, 4, z);                                        // pared que asegura el hueco
      put(mundo, new THREE.PlaneGeometry(5, 5), grieta, lado * 6.68, y, z).rotation.y = -lado * PI / 2;
      const g = new THREE.Group(); g.position.set(lado * 6.4, y, z); g.rotation.y = -lado * PI / 2; mundo.add(g);
      const d = new THREE.Group(); d.rotation.set((azar(i + 1) - 0.5) * 0.3, (i % 4 < 2 ? 1 : -1) * 0.4, (azar(i + 2) - 0.5) * 0.9); g.add(d);
      const P = ST.pantallas[tipo].mat;
      if (tipo === 2) { caja(d, 1.6, 3.1, 0.18, negro, 0, 0, 0); put(d, new THREE.PlaneGeometry(1.45, 2.9), P, 0, 0, 0.1); caja(d, 0.5, 0.09, 0.03, negro, 0, 1.38, 0.11); }
      else {
        caja(d, 3.3, 2.15, 0.14, negro, 0, 0.4, 0); put(d, new THREE.PlaneGeometry(3.1, 1.94), P, 0, 0.4, 0.08);
        caja(d, 3.4, 0.16, 2, alu, 0, -0.75, 0.9);
        for (let k = 0; k < 30; k++) caja(d, 0.22, 0.05, 0.2, negro, -1.35 + (k % 10) * 0.3, -0.65, 0.5 + Math.floor(k / 10) * 0.3);
      }
      return {d, y: d.rotation.z, i};
    });
  }

  const TOMAS = [
    {n: 'Seguimiento', p: [1.5, 5.5, -12], m: [0, 3.5, 5]},
    {n: 'De frente', p: [2, 3.8, 12], m: [0, 3.5, -2]},
    {n: 'Cámara de seguridad', p: [-4.5, 7.4, 11], m: [0, 2.5, 0]},
    {n: 'Primera persona', p: [0, 4.1, 0], m: [0, 3.8, 10]},
    {n: 'Sobre el hombro', p: [2.6, 5.2, 6.5], m: [0, 3.5, -16]},
    {n: 'De lado', p: [5.8, 3.6, 2], m: [0, 3, 0]}
  ];
  const CORTES = [[0, 0], [4, 1], [8, 2], [9.6, 3], [11.25, 4], [13.5, 1], [16.5, 5], [18, 0]];

  KD.scenes.backrooms = {
    title: 'Backrooms',
    duration: DUR,
    background: 0x3a3214,
    fog: [18, 75],
    ownBackground: true, hideFloor: true, pop: false, sway: 0,
    fields: [{id: 'letrero', label: 'Letrero de la puerta', value: 'KROM DIGITAL'}],
    toggles: [{id: 'criatura', label: 'Copia deforme', value: true}, {id: 'vhs', label: 'Grabando (REC)', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [{at: 0, gesture: 'backroomsKD', dur: 100000}],

    setup(S) {
      ST = {S, previo: -INTRO - 1};
      S.camera.near = 0.1; S.camera.far = 200; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0xfff0b0); L.key.color.set(0xfff4c8); L.key.position.set(2, 10, 4); L.back.intensity = 0; L.rim.intensity = 0.2;
      const mundo = new THREE.Group(); S.props.add(mundo); construir(mundo); detalles(mundo); incrustados(mundo);
      ST.polvo = puntos(S.props, 260, 0xfff2b0, 0.07, 0.6); ST.golpe = puntos(S.props, 120, 0xd8c98a, 0.35, 0.7); ST.mareo = puntos(S.props, 6, 0xffffff, 0.35, 1);
      ST.focos = [0, 1, 2].map(() => { const p = new THREE.PointLight(0xfff0b8, 0.6, 24); S.props.add(p); return p; });
      const mancha = new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false});
      ST.sombra = put(S.props, new THREE.CircleGeometry(1.2, 32), mancha, 0, 0.04, 0); ST.sombra.rotation.x = -PI / 2;
      ST.cosa = criatura(); S.props.add(ST.cosa);
      const texto = String(KD.fields.get(S.sceneName, this.fields[0])).trim();
      if (texto) put(S.props, new THREE.PlaneGeometry(8, 1.3), new THREE.MeshBasicMaterial({map: lienzo(512, 84, g => { g.fillStyle = '#070914'; g.fillRect(0, 0, 512, 84); g.fillStyle = '#fff'; g.font = '900 48px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 256, 45, 480); })}), 0, 7.2, PUERTA - 0.5).rotation.y = PI;
      const encima = (w, h, map) => { const m = put(S.props, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map, transparent: true, depthTest: false, depthWrite: false, fog: false})); m.renderOrder = 20; return m; };
      ST.rec = encima(1, 0.25, lienzo(256, 64, g => { g.fillStyle = '#ff2030'; g.beginPath(); g.arc(30, 32, 14, 0, PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = '700 34px monospace'; g.textBaseline = 'middle'; g.fillText('REC  KD-01', 56, 34); }));
      ST.blanco = encima(1, 1, null); ST.blanco.material.color.set(0xffffff);
    },

    update(t, S) {
      if (!ST) return;
      const s = t - INTRO, z = zKD(s), k = luz(s), L = S.lights;
      ST.escombros.forEach((m, i) => { const e = Math.max(0, t - 0.15 - azar(i) * 0.5), y = Math.max(0.08 + i * 0.004, 8 - 9 * e * e), q = Math.min(e, 0.95);
        m.position.set(Math.cos(i * 2.4) * (0.6 + q * (1.5 + azar(i + 2) * 2.5)), y, Math.sin(i * 2.4) * (0.6 + q * 2.5)); m.rotation.set(y > 0.2 ? e * 6 : 0, i, y > 0.2 ? e * 4 : 0); });
      const P = ST.polvo.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) P.setXYZ(i, (azar(i) - 0.5) * 14 + Math.sin(t * 0.4 + i) * 0.5, (azar(i + 1) * 8 + t * 0.15) % 8, z - 15 + azar(i + 2) * 35);
      P.needsUpdate = true;
      const G = ST.golpe.geometry.attributes.position, e = t - 1.1;                            // nube de polvo al caer
      for (let i = 0; i < G.count; i++) { const a = i * 2.4, q = (1 - Math.exp(-3 * e)) * (2 + azar(i) * 3); if (e < 0 || e > 1.8) G.setXYZ(i, 0, -9, 0); else G.setXYZ(i, Math.cos(a) * q, 0.2 + azar(i + 1) * e * 1.5, 2 + Math.sin(a) * q); }
      G.needsUpdate = true; ST.golpe.material.opacity = 0.7 * (1 - lim(e / 1.8));
      const M = ST.mareo.geometry.attributes.position;                                         // lucecitas de mareo
      for (let i = 0; i < 6; i++) { const a = t * 5 + i * PI / 3; M.setXYZ(i, Math.cos(a) * 1.3, 5.3 + Math.sin(a * 2) * 0.15, Math.sin(a) * 1.3); }
      M.needsUpdate = true; ST.mareo.visible = t > 3 && t < 4.6;
      const c = ST.ruido.getContext('2d'), n = Math.floor(t * 15);
      for (let y = 0; y < 48; y += 3) for (let x = 0; x < 64; x += 3) { const q = Math.floor(azar(n * 7 + x * 13 + y) * 220); c.fillStyle = 'rgb(' + q + ',' + q + ',' + q + ')'; c.fillRect(x, y, 3, 3); }
      ST.tele.needsUpdate = true;
      ST.colgantes.forEach((g, i) => { g.rotation.z = Math.sin(t * 2.2 + i * 2) * 0.22; });
      L.amb.intensity = 0.55 * k; L.key.intensity = 0.45 * k; ST.panel.color.set(0xfff8d8).multiplyScalar(Math.max(0.12, k));
      ST.focos.forEach((p, i) => { p.position.set(0, 7, Math.round(z / 9) * 9 + (i - 1) * 9); p.intensity = 0.6 * k; });
      ST.sombra.position.z = z;
      ST.cosa.visible = S.on('criatura') && s > 11.2 && s < 21.5;
      moverCriatura(ST.cosa, t, s, z - hueco(s));
      ST.puerta.rotation.y = -1.9 * suave(21.5, 22.8, s);
      if (s < ST.previo) ST.previo = -INTRO - 1;                                              // al reiniciar vuelven a sonar
      [[11.25, 'whoosh'], [13.5, 'whoosh'], [18.4, 'thump'], [21.5, 'thump']].forEach(([a, son]) => { if (ST.previo < a && s >= a && KD.audio && KD.audio.sfx) KD.audio.sfx(son); });
      if (ST.previo < 0.05 - INTRO && s >= 0.05 - INTRO) sonidoCaida();
      if (ST.previo < 1.1 - INTRO && s >= 1.1 - INTRO) sonidoGolpe();
      if (s > ST.previo && s - ST.previo < 0.5) {
        zumbido(0.16 * k);                                    // sigue el parpadeo: en el apagón casi se calla
        if (k < 1 && luz(ST.previo) === 1) ruido(audio(), 0.07, 5000, 0.2);                    // chasquido al fallar la luz
      }
      const cuadro = Math.floor(t * 12);
      if (cuadro !== ST.cuadro) { ST.cuadro = cuadro; ST.pantallas.forEach(p => { p.f(p.g, t); p.tex.needsUpdate = true; }); }
      ST.clavados.forEach(o => { const falla = azar(Math.floor(t * 9) + o.i * 31) > 0.93;       // vibran y fallan como un error del lugar
        o.d.rotation.z = o.y + Math.sin(t * 1.5 + o.i) * 0.04 + (falla ? 0.12 : 0); o.d.position.z = falla ? 0.15 : 0; });
      sonidosVivos(s, ST.previo);
      ST.previo = s;
    },

    camera(t, cam, S) {
      if (!ST) return;
      const sel = S.opt('camara') || 'auto';
      const s = t - INTRO;
      let n = 0;
      if (sel === 'auto') CORTES.forEach(([a, i]) => { if (s >= a) n = i; }); else n = +sel;
      const c = TOMAS[n], z = zKD(s), tiembla = velocidad(s) > 5 ? 0.14 : 0.02 + 0.45 * Math.exp(-Math.abs(t - 1.15) * 7), fpv = n === 3;
      cam.up.set(0, 1, 0); cam.fov = fpv ? 78 : 55; cam.updateProjectionMatrix();
      cam.position.set(c.p[0] + Math.sin(t * 23) * tiembla, c.p[1] + Math.sin(t * 17) * tiembla, z + c.p[2]);
      const a = fpv ? giro(s) + (s > 8 && s < 10.8 ? Math.sin((s - 8) * 2.4) * 1.1 : 0) : 0;
      cam.lookAt(c.m[0] + Math.sin(a) * 10, c.m[1], z + (fpv ? Math.cos(a) * 10 : c.m[2]));
      if (sel === 'auto' && t < INTRO) {                                                       // toma de la caída
        const giraCam = suave(1.6, 4, t); cam.position.x += 5 - 3 * giraCam; cam.position.y = 2 + 2.5 * giraCam + Math.sin(t * 40) * 0.3 * Math.exp(-Math.abs(t - 1.15) * 7); cam.position.z = 11 - 20 * suave(3, 4, t);
        cam.lookAt(0, Math.min(7, altura(t) + 2), 1.5);
      }
      if (sel === 'auto' && s > 12.15 && s < 12.95 && S.on('criatura')) {                      // primer plano del rostro duplicado
        const cz = z - hueco(s); cam.fov = 48 - 8 * suave(12.15, 12.95, s); cam.updateProjectionMatrix();
        cam.position.set(1.2, 4.8, cz + 8); cam.lookAt(0.2, 4.6, cz);
      }
      S.rig.head.visible = !fpv;
      cam.updateMatrixWorld();
      const alto = 2 * Math.tan(cam.fov * PI / 360), ancho = alto * cam.aspect, lado = Math.min(ancho, alto) * 0.34;
      const frente = (m, x, y) => { m.position.set(x, y, -1).applyMatrix4(cam.matrixWorld); m.quaternion.copy(cam.quaternion); };
      ST.rec.visible = S.on('vhs') && t % 1 < 0.75; ST.rec.scale.setScalar(lado);
      frente(ST.rec, -ancho / 2 + lado * 0.6, alto / 2 - lado * 0.3);
      const blanco = suave(24.2, 25.6, s); ST.blanco.visible = blanco > 0; ST.blanco.material.opacity = blanco; ST.blanco.scale.set(ancho, alto, 1); frente(ST.blanco, 0, 0);
    }
  };
})();