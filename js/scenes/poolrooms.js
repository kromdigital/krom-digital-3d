// ESCENA: "Poolrooms" — continuación de Backrooms: KD aparece bajo el agua, sube, descubre las piscinas, nada y sale. Sin entidades.
// Instalar: js/scenes/poolrooms.js y en index.html: <script src="js/scenes/poolrooms.js"></script>
(function () {
  const PI = Math.PI, DUR = 64;
  const lim = v => Math.max(0, Math.min(1, v)), suave = (a, b, x) => { const k = lim((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.25, metalness: 0.05, ...extra});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const repetir = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  let ST = null;

  // ---------- Recorrido: [segundo, altura, avance, inclinación] (el agua está en y = 0) ----------
  const K = [[0, -14, 0, -0.3], [2.5, -13, 0, 0.1], [7.5, -5, 0, 0.15], [8.5, -1.8, 0, 0], [9.6, -3.8, 0, 0], [10.6, -3.5, 0, 0], [13.5, -3.6, 0, 0],
    [15, -0.5, 1, 1.35], [19.5, -0.5, 16, 1.35], [21, -3.3, 20.6, 0], [24, 0.6, 28, 0], [30, 0.6, 44, 0], [53, 0.6, 176, 0], [55, 0.6, 178, 0]];
  const SUBE = 0.9;                                          // segundos por escalón
  function escalera(t) {
    const c = Math.min(4, (t - 21) / SUBE), n = Math.min(3, Math.floor(c)), f = c - n;
    if (t > 21 + 4 * SUBE) { const u = lim((t - 24.6) / 0.4); return {y: 0.6, z: 25.8 + 3.2 * u, incl: 0, n: 4, f: 0}; }
    return {y: -3.3 + 0.975 * (n + suave(0.12, 0.65, f)), z: 20.6 + 1.3 * (n + suave(0.3, 0.95, f)), incl: 0.22 * Math.sin(f * PI) + 0.05, n, f};
  }
  function ruta(t) {
    if (t >= 21) return escalera(t);
    let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], u = lim((t - a[0]) / (b[0] - a[0])), k = i === 7 || i === 10 || i === 11 ? u : u * u * (3 - 2 * u);
    return {y: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, incl: a[3] + (b[3] - a[3]) * k};
  }

  const W = [[25, 0, 29, 0], [30, 1.8, 60, 0], [35, -1.8, 87, 0], [40, 1.5, 114, 0], [45, -1.5, 141, 0], [49, 0, 161, 0], [52.5, 0, 174.7, 0], [64, 0, 174.7, 0]];
  function punto(t) {
    let i = 0; while (i < W.length - 2 && t >= W[i + 1][0]) i++;
    const a = W[i], b = W[i + 1], u = lim((t - a[0]) / (b[0] - a[0]));
    return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u);
  }
  const suavizado = (t, v) => { const q = [-v, -v / 2, 0, v / 2, v].map(d => punto(t + d)); return [0, 1, 2].map(k => q.reduce((m, p) => m + p[k], 0) / 5); };   // curvas redondeadas
  const rumbo = (t, v) => { const a = suavizado(t - v, 0.5), b = suavizado(t + v, 0.5), dx = b[0] - a[0], dz = b[1] - a[1]; return Math.hypot(dx, dz) < 0.3 ? 0 : Math.atan2(dx, dz); };
  function lugar(t) {                                      // posición, altura, inclinación y cuánto va nadando
    if (t < 25) return Object.assign(ruta(t), {x: 0, nada: 0, giro: 0});
    const [x, z, n] = suavizado(t, 0.5);
    const asoma = suave(53, 54.6, t), resbala = suave(56, 57.2, t), u = Math.max(0, t - 57.1);
    const tambaleo = Math.sin((t - 56) * 13) * 0.3 * Math.sin(lim((t - 56) / 1.2) * PI);
    return {x, z: z + 1.9 * resbala + 3.4 * (1 - Math.exp(-u)), nada: n, y: Math.max(-62, 0.6 - 1.1 * n + 7 * n * (1 - n) - 3.6 * u * u),
      incl: 1.35 * n + 0.42 * asoma + tambaleo + u * 1.5, giro: rumbo(t, 0.35) * suave(25, 26, t) * (1 - asoma), cae: u};
  }

  KD.gestures.poolrooms = (r, t, w) => {
    if (!r.legs) return;
    const enEscena = ST && ST.S.current === KD.scenes.poolrooms;
    if (enEscena) w = 1;
    const piernas = [[r.legs.L, 0, -1], [r.legs.R, PI, 1]], brazos = [[r.armL, 0, -1], [r.armR, PI, 1]];
    let cx = 0, cy = Math.sin(t * 0.8) * 0.2;
    if (t < 8.5) {                                          // flota y sube nadando
      const f = t * 5, fuerza = suave(2, 3.5, t);
      brazos.forEach(([b, d, s]) => { r.to(b.sh, 'z', s * (1.6 + Math.sin(f) * 1.1 * fuerza), w); r.to(b.sh, 'x', -0.3 + Math.sin(t * 2 + d) * 0.3, w); r.to(b.el, 'x', -0.5, w); });
      piernas.forEach(([p, d]) => { r.to(p.hip, 'x', Math.sin(t * 8 + d) * (0.2 + 0.5 * fuerza), w); r.to(p.knee, 'x', 0.4 + Math.max(0, Math.cos(t * 8 + d)) * 0.6, w); });
      cx = t < 2.5 ? 0.35 : -0.4;
    } else if (t < 14) {                                    // flota en la superficie y mira alrededor
      brazos.forEach(([b, d, s]) => { r.to(b.sh, 'z', s * (1.25 + Math.sin(t * 3) * 0.3), w); r.to(b.sh, 'x', -0.5 + Math.sin(t * 3 + d) * 0.3, w); r.to(b.el, 'x', -0.8, w); });
      piernas.forEach(([p, d]) => { r.to(p.hip, 'x', Math.sin(t * 4 + d) * 0.45, w); r.to(p.knee, 'x', 0.7, w); });
      cy = Math.sin((t - 10) * 1.5) * 1.15 * suave(10, 10.6, t);
      cx = t < 9.6 ? Math.sin(t * 30) * 0.3 : -0.2 * suave(11.5, 12, t) * (1 - suave(13, 13.5, t));
    } else if (t < 20.3) {                                  // nado de crol
      const f = t * 4.2;
      brazos.forEach(([b, d, s]) => { r.to(b.sh, 'x', -((f + d) % (PI * 2)), w); r.to(b.sh, 'z', s * 0.3, w); r.to(b.el, 'x', -0.35, w); });
      piernas.forEach(([p, d]) => { r.to(p.hip, 'x', Math.sin(t * 11 + d) * 0.45, w); r.to(p.knee, 'x', 0.25, w); });
      cx = -1.1; cy = Math.sin(f) * 0.35;
    } else {                                                // camina y nada por los distintos caminos
      const p0 = lugar(t), n = p0.nada, v = t < 25 ? 1 : 1 - suave(52, 52.6, t), f = t < 25 ? p0.z * 1.5 : t * 7.5, c = t * 4.4;
      piernas.forEach(([p, d]) => { r.to(p.hip, 'x', -Math.sin(f + d) * 0.75 * v, w); r.to(p.knee, 'x', Math.max(0, Math.cos(f + d)) * 1.1 * v, w);
        r.to(p.hip, 'x', Math.sin(t * 11 + d) * 0.45, w * n); r.to(p.knee, 'x', 0.25, w * n); });
      brazos.forEach(([b, d, q]) => { r.to(b.sh, 'x', Math.sin(f + d) * 0.6 * v, w); r.to(b.sh, 'z', q * 0.12, w); r.to(b.el, 'x', -0.3, w);
        if (n > 0.5) { r.to(b.sh, 'x', -((c + d) % (PI * 2)), w); r.to(b.sh, 'z', q * 0.3, w); } });
      if (t >= 21 && t < 24.6) {                             // una pierna sube al escalón y la otra empuja
        const e = escalera(t), alza = Math.sin(lim(e.f / 0.75) * PI), sigue = Math.sin(lim((e.f - 0.35) / 0.65) * PI), guia = e.n % 2;
        piernas.forEach(([p], i) => { const k = i === guia ? alza : sigue; r.to(p.hip, 'x', (i === guia ? -1.3 : -0.75) * k + (i === guia ? 0 : 0.25 * alza), w); r.to(p.knee, 'x', (i === guia ? 1.6 : 1.3) * k, w); });
        brazos.forEach(([b, d, q], i) => { const k = (i === guia ? 1 : -1) * alza; r.to(b.sh, 'x', 0.55 * k - 0.1, w); r.to(b.sh, 'z', q * 0.28, w); r.to(b.el, 'x', -0.55, w); });
      }
      cy = Math.sin(t * 1.1) * 0.95 * suave(24, 25, t) * (1 - n) * v; cx = -1.1 * n + (t > 21 && t < 24.6 ? 0.3 : 0);
      if (t > 53 && t < 56) {                                // se asoma al vacío
        const a = suave(53, 54.6, t); cx = 0.55 * a; cy = Math.sin((t - 54) * 1.8) * 0.45;
        brazos.forEach(([b, d, q]) => { r.to(b.sh, 'x', 0.7, w * a); r.to(b.sh, 'z', q * 0.4, w * a); });
        piernas.forEach(([p]) => { r.to(p.knee, 'x', 0.3, w * a); r.to(p.hip, 'x', -0.2, w * a); });
      }
      if (t >= 56) {                                         // resbala y manotea mientras cae
        cx = t < 57.1 ? -0.4 : -0.5 + Math.sin(t * 7) * 0.2; cy = Math.sin(t * 9) * 0.5;
        brazos.forEach(([b, d, q]) => { r.to(b.sh, 'x', -1.4 + Math.sin(t * 15 + d) * 1.5, w); r.to(b.sh, 'z', q * (1.9 + Math.cos(t * 13 + d) * 0.6), w); r.to(b.el, 'x', -0.6, w); });
        piernas.forEach(([p, d]) => { r.to(p.hip, 'x', Math.sin(t * 12 + d) * 1.1 - 0.3, w); r.to(p.knee, 'x', 0.8 + Math.sin(t * 10 + d) * 0.7, w); });
      }
    }
    const p = lugar(t);
    r.to(r.head, 'x', cx, w); r.to(r.head, 'y', cy, w); r.to(r.tie, 'x', t < 20 ? -0.7 + Math.sin(t * 3) * 0.2 : -0.05, w); r.to(r.tie, 'z', t < 14 ? Math.sin(t * 2) * 0.5 : 0, w);
    if (!enEscena) return;
    // giro + inclinación al nadar, convertidos al orden de rotación que usa el personaje
    const yaw = p.giro, roll = (t > 14.5 && t < 20) || p.nada > 0.5 ? Math.sin(t * 4.3) * 0.16 : 0;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.incl, yaw, roll, 'YXZ')), e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    r.to(r.root, 'x', e.x, 1); r.to(r.root, 'y', e.y, 1); r.to(r.root, 'z', e.z, 1);
    const atras = 2.4 * Math.sin(p.incl) * (p.nada || 0);                                     // al nadar, el centro del cuerpo sigue la ruta
    const vuelta = p.cae ? suave(57.1, 57.8, t) : 0;                                        // al caer gira sobre su centro
    Object.assign(r.base, {x: p.x - Math.sin(yaw) * atras, y: p.y + 2.5 * (1 - Math.cos(p.incl)) * vuelta + (t > 8.5 && t < 20 ? Math.sin(t * 2.4) * 0.12 : 0), z: p.z - Math.cos(yaw) * atras - 2.5 * Math.sin(p.incl) * vuelta, yaw: 0, scale: 1});
    r.bob = 0; r.snap();
  };

  const ola = (x, z, t) => Math.sin(x * 0.6 + t * 1.6) * 0.1 + Math.cos(z * 0.5 + t * 1.3) * 0.09 + Math.sin((x + z) * 1.7 + t * 3) * 0.035 + Math.sin((x * 0.8 - z) * 2.5 - t * 3.6) * 0.022;

  // ---------- Ruido procedural ----------
  const rejilla = (x, y, z) => azar(x * 1.7 + y * 57.3 + z * 113.9);
  function ruido3(x, y, z, per = 0) {                      // ruido suave; con "per" la textura se repite sin costuras
    const m = v => per ? ((v % per) + per) % per : v, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = v => v * v * (3 - 2 * v), u = f(x - xi), v = f(y - yi), w = f(z - zi), L = (a, b, k) => a + (b - a) * k;
    const n = (i, j, k) => rejilla(m(xi + i), m(yi + j), zi + k);
    return L(L(L(n(0, 0, 0), n(1, 0, 0), u), L(n(0, 1, 0), n(1, 1, 0), u), v), L(L(n(0, 0, 1), n(1, 0, 1), u), L(n(0, 1, 1), n(1, 1, 1), u), v), w);
  }
  const fbm = (x, y, z, per = 0) => ruido3(x, y, z, per) * 0.57 + ruido3(x * 2, y * 2, z * 2, per * 2) * 0.29 + ruido3(x * 4, y * 4, z * 4, per * 4) * 0.14;
  function ensuciar(tex, lado) {                           // humedad y manchas sobre los azulejos
    const g = tex.image.getContext('2d'), p = lado / 64;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const n = fbm(x / 16, y / 16, 0.5, 4); g.fillStyle = n > 0.52 ? 'rgba(40,90,80,' + (n - 0.52) * 0.75 + ')' : 'rgba(255,255,255,' + (0.52 - n) * 0.45 + ')'; g.fillRect(x * p, y * p, p, p); }
    tex.needsUpdate = true;
  }
  function esculpir(geo, amp, frec) {                      // desplaza cada vértice sobre su normal
    const P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = (fbm(x * frec + 7, y * frec + 3, z * frec) - 0.5) * amp;
      P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); }
    geo.computeVertexNormals(); return geo;
  }
  function columna(r, h) {                                 // columna estriada con base y capitel
    const geo = new THREE.CylinderGeometry(r, r, h, 64, 70, true), P = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x);
      const remate = Math.pow(lim((Math.abs(y) - h / 2 + 2.2) / 2.2), 2) * 0.45, k = 1 - 0.07 * Math.pow(Math.abs(Math.sin(a * 8)), 0.6) + remate + (fbm(x * 2, y * 0.7, z * 2) - 0.5) * 0.05;
      P.setXYZ(i, x * k, y, z * k); uv.setXY(i, uv.getX(i) * PI * 2 * r, uv.getY(i) * h); }
    geo.computeVertexNormals(); return geo;
  }
  function roca(w, h, amp) {                               // pared de roca que se oscurece hacia abajo
    const geo = esculpir(new THREE.PlaneGeometry(w, h, 130, 110), amp, 0.17), P = geo.attributes.position, col = [];
    for (let i = 0; i < P.count; i++) { const k = Math.pow(lim((P.getY(i) + h / 2) / h), 2.2) * (0.6 + 0.8 * fbm(P.getX(i) * 0.3, P.getY(i) * 0.3, 2)); col.push(0.34 * k, 0.55 * k, 0.55 * k); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.85, flatShading: true, fog: false}));
  }

  // ---------- Arquitectura ----------
  function construir(mundo) {
    const azulejo = lienzo(128, 128, g => { g.fillStyle = '#9fb8b4'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 228 + Math.floor(azar(x + y * 4) * 22); g.fillStyle = 'rgb(' + (v - 8) + ',' + v + ',' + (v - 3) + ')'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x * 32 + 3, y * 32 + 3, 26, 3); } });
    const base = mat(0xffffff, {map: repetir(azulejo, 0.25, 0.25), emissive: 0x1b2b2a});
    ensuciar(azulejo, 128);
    const bloque = (w, h, d, x, y, z) => { const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < 24; i++) { const [a, b] = dim[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); } return put(mundo, geo, base, x, y, z); };
    const arcos = (largo, n, x, z, giro, piso = 0.6) => {                                    // muro con arcos
      const s = new THREE.Shape(); s.moveTo(-largo / 2, -18); s.lineTo(largo / 2, -18); s.lineTo(largo / 2, 16); s.lineTo(-largo / 2, 16);
      for (let i = 0; i < n; i++) { const c = -largo / 2 + (i + 0.5) * largo / n, h = new THREE.Path(); h.moveTo(c - 4, piso); h.lineTo(c - 4, 7); h.absarc(c, 7, 4, PI, 0, true); h.lineTo(c + 4, piso); s.holes.push(h); }
      const m = put(mundo, new THREE.ExtrudeGeometry(s, {depth: 1.4, bevelEnabled: false, curveSegments: 32}), base, x, 0, z); m.rotation.y = giro;
    };
    arcos(104, 7, -22, 22, PI / 2); arcos(104, 7, 22, 22, PI / 2); arcos(44, 3, 0, 58, 0); arcos(44, 3, 0, -30, 0);
    bloque(1, 34, 130, -34, -1, 22); bloque(1, 34, 130, 36, -1, 22); bloque(80, 34, 1, 0, -1, -44);   // salas detrás de los arcos
    bloque(80, 1, 130, 0, -18.5, 18); bloque(44, 18, 32, 0, -8.4, 42);                                            // fondo y terraza
    for (let i = 0; i < 5; i++) bloque(10, 14 + i * 0.975, 1.35, 0, -10.3 + i * 0.4875, 20.6 + i * 1.3);          // escalones
    [-1, 1].forEach(s => { bloque(17, 18.6, 7, s * 13.5, -8.7, 23.4);
      for (let z = -18; z <= 16; z += 11) { put(mundo, columna(1.3, 34), base, s * 12, -1, z); put(mundo, new THREE.TorusGeometry(1.35, 0.25, 12, 40), base, s * 12, 0.2, z).rotation.x = PI / 2; }
      const barra = mat(0xdfe6ea, {metalness: 0.9, roughness: 0.15});
      [-0.7, 0.7].forEach(q => put(mundo, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 5.6, -3, 21 + q), V(s * 5.6, 1.5, 24.5 + q), V(s * 5.6, 3, 26 + q), V(s * 5.6, 0.6, 28 + q)]), 40, 0.14, 12), barra)); });
    bloque(80, 1, 130, 0, 16.5, 18);
    const cielo = new THREE.MeshBasicMaterial({color: 0xf4ffff, fog: false});
    const rayo = new THREE.MeshBasicMaterial({color: 0xcffff4, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending});
    for (let z = -20; z <= 56; z += 19) [-9, 9].forEach(x => { put(mundo, new THREE.CircleGeometry(3.6, 40), cielo, x, 15.95, z).rotation.x = PI / 2;
      put(mundo, new THREE.CylinderGeometry(3.4, 6, 18, 32, 1, true), rayo, x, 7, z); });
    // aros flotantes y pelotas
    ST.flotan = [[-6, 6, 0xff6a8a], [7, 12, 0x35b8ff], [-8, -8, 0xffffff], [6, -4, 0xffa040], [8, 2, 0x6bd68a]].map(([x, z, c], i) => {
      if (i % 2) return put(mundo, new THREE.SphereGeometry(0.9, 32, 24), mat(c), x, 0.4, z);
      const a = put(mundo, new THREE.TorusGeometry(1.4, 0.5, 20, 48), mat(c), x, 0.2, z); a.rotation.x = PI / 2; return a; });
    // reflejos ondulantes (cáusticas)
    const caus = lienzo(256, 256, g => { g.strokeStyle = 'rgba(190,255,245,0.7)'; g.lineWidth = 2.5;
      for (let i = 0; i < 90; i++) { const x = azar(i) * 256, y = azar(i + 1) * 256, r = 12 + azar(i + 2) * 22; [-256, 0, 256].forEach(a => [-256, 0, 256].forEach(b => { g.beginPath(); g.ellipse(x + a, y + b, r, r * 0.75, i, 0, PI * 2); g.stroke(); })); } });
    ST.caus = repetir(caus, 4, 5);
    const mc = new THREE.MeshBasicMaterial({map: ST.caus, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending});
    put(mundo, new THREE.PlaneGeometry(44, 52), mc, 0, -17.9, -5).rotation.x = -PI / 2;
    [-20.5, 21.9].forEach(x => put(mundo, new THREE.PlaneGeometry(52, 18), mc, x, -9, -5).rotation.y = x < 0 ? PI / 2 : -PI / 2);
    // superficie del agua
    ST.agua = put(mundo, new THREE.PlaneGeometry(68, 66, 90, 90), new THREE.MeshStandardMaterial({color: 0x2fd0cc, transparent: true, opacity: 0.55, roughness: 0.04, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false}), 0, 0, -7);
    ST.agua.rotation.x = -PI / 2;
    const rizo = lienzo(128, 128, g => { for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
        const n = fbm(x / 16 + fbm(x / 32, y / 32, 3, 4), y / 16, 1, 8), v = Math.floor(255 * Math.pow(1 - Math.abs(n * 2 - 1), 2)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, y, 1, 1); } });
    ST.rizo = repetir(rizo, 11, 18); Object.assign(ST.agua.material, {bumpMap: ST.rizo, bumpScale: 0.16, opacity: 0.62});
    ST.ondas = [0, 1, 2].map(() => { const o = put(mundo, new THREE.TorusGeometry(1, 0.035, 8, 64), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false}), 0, 0.12, 0); o.rotation.x = PI / 2; return o; });
    const puntos = (n, size, op) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const o = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xeaffff, size, transparent: true, opacity: op, depthWrite: false})); o.frustumCulled = false; mundo.add(o); return o; };
    ST.burbujas = puntos(240, 0.22, 0.8); ST.salpica = puntos(260, 0.25, 0.9);

    // pasarela, paredes y techo del recorrido (z de 58 a 192)
    bloque(9, 18, 118, 0, -8.4, 117);                                                        // pasarela
    bloque(80, 1, 118, 0, -4, 117); bloque(80, 1, 124, 0, 16.5, 145);
    [-34, 36].forEach(x => bloque(1, 34, 120, x, -1, 147));
    [96, 138].forEach(z => arcos(44, 3, 0, z, 0, -4));
    bloque(9, 4.6, 1.4, 0, -1.7, 96.7); bloque(9, 4.6, 1.4, 0, -1.7, 138.7);
    put(mundo, new THREE.PlaneGeometry(68, 118), mc, 0, -3.45, 117).rotation.x = -PI / 2;
    ST.agua2 = put(mundo, new THREE.PlaneGeometry(68, 118, 80, 200), ST.agua.material, 0, 0, 117); ST.agua2.rotation.x = -PI / 2;
    const metal = mat(0xdfe6ea, {metalness: 0.9, roughness: 0.15});
    const pasos = [], tramos = [[59, 175.5]];
    [-4.2, 4.2].forEach(x => { tramos.forEach(([a, b]) => put(mundo, new THREE.CylinderGeometry(0.1, 0.1, b - a, 10), metal, x, 2.2, (a + b) / 2).rotation.x = PI / 2);
      for (let z = 60; z <= 175; z += 4) if (!pasos.some(([a, b]) => z > a && z < b)) put(mundo, new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8), metal, x, 1.4, z); });
    // ---- piso de mosaico tipo baño ----
    const mosaico = lienzo(256, 256, g => { g.fillStyle = '#7d8f92'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f4f7f5' : '#8fd0d4'; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x * 32 + 4, y * 32 + 4, 20, 3); }
      g.fillStyle = '#1f5f73'; for (let y = 0; y <= 8; y += 2) for (let x = 0; x <= 8; x += 2) { g.save(); g.translate(x * 32, y * 32); g.rotate(PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); } });
    ensuciar(mosaico, 256);
    const piso = (w, d, x, y, z) => { const t = repetir(mosaico.clone(), w / 5, d / 5); t.needsUpdate = true;
      put(mundo, new THREE.PlaneGeometry(w, d), mat(0xffffff, {map: t, roughness: 0.12, metalness: 0.15}), x, y, z).rotation.x = -PI / 2; };
    piso(9, 118, 0, 0.62, 117); piso(44, 32, 0, 0.62, 42); piso(68, 118, 0, -3.47, 117); piso(44, 52, 0, -17.96, -5);
    [-1, 1].forEach(q => [110, 121].forEach(z => piso(7, 6, q * 8.5, 0.63, z)));
    // coladeras, regaderas, toallas y bancas
    const negro = mat(0x22282c), cromo = mat(0xd7dde2, {metalness: 0.9, roughness: 0.15});
    for (let z = 36; z <= 172; z += 9) { put(mundo, new THREE.CylinderGeometry(0.7, 0.7, 0.05, 32), cromo, 2.6, 0.65, z);
      for (let i = -2; i <= 2; i++) put(mundo, new THREE.BoxGeometry(0.09, 0.02, 1.1 - Math.abs(i) * 0.2), negro, 2.6 + i * 0.22, 0.69, z); }
    [-1, 1].forEach(q => { for (let z = 66; z <= 171; z += 15) { const x = q * 26;
        put(mundo, new THREE.CylinderGeometry(0.15, 0.15, 12, 10), cromo, x, 2, z); put(mundo, new THREE.CylinderGeometry(0.12, 0.12, 2, 10), cromo, x - q, 8, z).rotation.z = PI / 2;
        put(mundo, new THREE.CylinderGeometry(0.7, 0.3, 0.4, 24), cromo, x - q * 2, 7.8, z); } });
    [[-8.5, 110, 0xff6a8a], [8.5, 121, 0x35b8ff], [-8.5, 121, 0xffa040]].forEach(([x, z, c]) => { put(mundo, new THREE.BoxGeometry(2, 0.12, 3), mat(c, {roughness: 0.9}), x - 2, 0.72, z);
      put(mundo, new THREE.CylinderGeometry(0.4, 0.4, 2, 20), mat(0xffffff, {roughness: 0.9}), x + 2, 1.05, z).rotation.z = PI / 2; });
    // sala 1: bosque de columnas
    for (let z = 64; z <= 92; z += 7) [-17, -9, 9, 17].forEach(x => { put(mundo, columna(1.1, 20), base, x, 6, z); put(mundo, new THREE.TorusGeometry(1.15, 0.22, 10, 32), base, x, 0.2, z).rotation.x = PI / 2; });
    // sala 2: cascadas y camastros
    const chorro = lienzo(64, 256, g => { for (let i = 0; i < 240; i++) { g.fillStyle = 'rgba(220,255,255,' + (0.2 + azar(i) * 0.6) + ')'; g.fillRect(azar(i + 1) * 64, azar(i + 2) * 256, 1 + azar(i + 3) * 2.5, 12 + azar(i + 4) * 40); } });
    ST.chorro = repetir(chorro, 2, 1);
    const cascada = new THREE.MeshBasicMaterial({map: ST.chorro, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide});
    [-1, 1].forEach(q => [103, 115, 129].forEach(z => { bloque(3, 1.2, 6, q * 21, 11, z); put(mundo, new THREE.PlaneGeometry(5, 11), cascada, q * 19.4, 5.5, z).rotation.y = PI / 2; }));
    [-1, 1].forEach(q => [110, 121].forEach(z => { bloque(7, 4.6, 6, q * 8.5, -1.7, z); const c = mat(0xffd23b);
      put(mundo, new THREE.BoxGeometry(1.6, 0.2, 3.2), c, q * 8.5, 1.2, z); put(mundo, new THREE.BoxGeometry(1.6, 0.2, 1.4), c, q * 8.5, 1.7, z + 1.9).rotation.x = -0.8; }));
    // sala 3: arcos redondos, lámparas, plantas y puerta final
    const luz = new THREE.MeshBasicMaterial({color: 0xfff6d0}), verde = mat(0x2f8f4e, {roughness: 0.8});
    for (let z = 146; z <= 173; z += 9) { put(mundo, new THREE.TorusGeometry(7, 0.7, 16, 64, PI), base, 0, 0.6, z); put(mundo, new THREE.TorusGeometry(6.2, 0.1, 8, 64, PI), luz, 0, 0.6, z);
      [-13, 13].forEach(x => { put(mundo, new THREE.SphereGeometry(1, 24, 16), luz, x, 0.5, z); bloque(3, 5, 3, x * 1.6, -1, z);
        for (let i = 0; i < 9; i++) { const h = put(mundo, new THREE.SphereGeometry(1, 10, 6), verde, x * 1.6, 2.6, z); h.scale.set(0.3, 2, 0.1); h.rotation.set(Math.sin(i * 2.4) * 0.8, i, Math.cos(i * 2.4) * 0.8, 'YXZ'); } }); }
    // ---- el abismo: paredes que se pierden en la oscuridad y agua que se derrama ----
    const fondo = new THREE.MeshBasicMaterial({fog: false, side: THREE.DoubleSide, map: lienzo(64, 512, g => { const f = g.createLinearGradient(0, 0, 0, 512);
      [[0, '#bfeee6'], [0.2, '#4f9c9a'], [0.45, '#0d3038'], [0.7, '#01070a'], [1, '#000000']].forEach(([a, c]) => f.addColorStop(a, c)); g.fillStyle = f; g.fillRect(0, 0, 64, 512); })});
    put(mundo, new THREE.PlaneGeometry(80, 100), fondo, 0, -34, 212);
    [-33.4, 33.4].forEach(x => put(mundo, new THREE.PlaneGeometry(38, 100), fondo, x, -34, 194).rotation.y = PI / 2);
    [[80, 72, 7, 0, -40, 208, PI], [36, 72, 6, -30, -40, 192, PI / 2], [36, 72, 6, 30, -40, 192, -PI / 2], [80, 72, 2.6, 0, -40, 174.4, 0]]
      .forEach(([w, h, amp, x, y, z, giro]) => { const m = roca(w, h, amp); m.position.set(x, y, z); m.rotation.y = giro; mundo.add(m); });
    for (let i = 0; i < 26; i++) { const r = put(mundo, esculpir(new THREE.IcosahedronGeometry(0.4 + azar(i) * 0.8, 3), 0.7, 1.8), mat(0x8fa9a6, {flatShading: true, roughness: 0.8}),
        (i % 2 ? 1 : -1) * (4.6 + azar(i + 1) * 9), 0.1 - azar(i + 2) * 3, 175.6 + azar(i + 3) * 1.6); r.rotation.set(i, i * 2, i * 3); }                       // borde roto
    for (let i = 0; i < 30; i++) put(mundo, esculpir(new THREE.IcosahedronGeometry(0.5 + azar(i + 40) * 1.1, 3), 0.8, 1.3), mat(0x5f8f8a, {roughness: 0.9}), (i % 2 ? 1 : -1) * (6 + azar(i + 41) * 13), -3.4, 62 + azar(i + 42) * 108).scale.y = 0.5;   // piedras en el fondo
    put(mundo, new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({color: 0x000000, fog: false}), 0, -70, 194).rotation.x = -PI / 2;
    [-19, 19].forEach(x => put(mundo, new THREE.PlaneGeometry(29, 30), cascada, x, -14.9, 176.15));
    put(mundo, new THREE.BoxGeometry(9.2, 0.25, 0.5), mat(0xffd23b, {roughness: 0.6}), 0, 0.66, 175.8);      // franja de aviso en el borde
    for (let z = 70; z <= 180; z += 22) [-10, 10].forEach(x => { put(mundo, new THREE.CircleGeometry(3.6, 40), cielo, x, 15.95, z).rotation.x = PI / 2; put(mundo, new THREE.CylinderGeometry(3.4, 6, 17, 32, 1, true), rayo, x, 7.5, z); });
    ST.patos = Array.from({length: 26}, (_, i) => { const g = new THREE.Group(), am = mat(0xffd23b); mundo.add(g);
      put(g, new THREE.SphereGeometry(0.6, 20, 14), am).scale.set(1, 0.7, 1.3); put(g, new THREE.SphereGeometry(0.36, 16, 12), am, 0, 0.55, 0.45); put(g, new THREE.ConeGeometry(0.14, 0.35, 10), mat(0xff7a20), 0, 0.5, 0.88).rotation.x = PI / 2;
      g.position.set((i % 2 ? 1 : -1) * (5.6 + azar(i) * 9), 0.25, 60 + i * 4.4); return g; });
  }

  // ---------- Sonido (pasa por el mezclador de audio.js para que se grabe) ----------
  let AC = null, AGUA = null;
  const mezclador = () => KD.audio && KD.audio.salida ? KD.audio.salida() : null;
  const audio = () => { const m = mezclador(), c = (m && m.ctx) || AC || (AC = new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume(); return c; };
  const salida = c => { const m = mezclador(); return m && m.ctx === c ? m.bus : c.destination; };
  function tono(f0, f1, dur, vol, espera = 0, tipo = 'sine') { const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + espera;
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.4, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(salida(c)); o.start(t); o.stop(t + dur); }
  function buffer(c, dur, caida) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, caida); return b; }
  function chapoteo(dur, corte, vol) { const c = audio(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = buffer(c, dur, 2); f.type = 'lowpass'; f.frequency.value = corte; g.gain.value = vol; n.connect(f).connect(g).connect(salida(c)); n.start(); }
  function sonidos(t, previo) {
    const c = audio(), ahora = c.currentTime, bajo = t < 8.3;
    if (!AGUA || AGUA.c !== c) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = buffer(c, 2, 0); n.loop = true; f.type = 'lowpass'; g.gain.value = 0; n.connect(f).connect(g).connect(salida(c)); n.start(); AGUA = {c, f: f.frequency, g: g.gain}; }
    AGUA.f.setTargetAtTime(bajo ? 220 : 700, ahora, 0.08);
    AGUA.g.cancelScheduledValues(ahora); AGUA.g.setTargetAtTime(bajo ? 0.3 : 0.05 + 0.22 * suave(46, 55, t), ahora, 0.08); AGUA.g.setTargetAtTime(0, ahora + 0.25, 0.08);
    const cada = (seg, ini, fin) => t >= ini && t < fin && Math.floor(t / seg) !== Math.floor(previo / seg), cruza = a => previo < a && t >= a;
    if (cada(0.45, 0.5, 8)) tono(250 + Math.random() * 350, 900, 0.12, 0.1);                        // burbujas
    if (cruza(8.3)) { chapoteo(1.3, 3500, 0.8); tono(200, 60, 0.5, 0.4); }                          // sale a la superficie
    if (cada(1.7, 9, DUR)) [0, 0.22, 0.44].forEach((e, i) => tono(900, 1700, 0.09, 0.14 / (i * 2 + 1), e));   // goteo con eco
    if (cada(0.75, 14.5, 20) || (cada(0.75, 24, 69) && lugar(t).nada > 0.6)) chapoteo(0.45, 2200, 0.35);                                           // brazadas
    if (cada(0.45, 21, 52.5) && lugar(t).nada < 0.3) chapoteo(0.14, 1200, 0.4);
    if (t > 24 && (lugar(t).nada > 0.5) !== (lugar(previo).nada > 0.5)) chapoteo(0.9, 3000, 0.7);   // entra o sale del agua                                            // pasos mojados
    if (cada(5, 9.5, 50)) [[220, 277, 330], [196, 247, 294]][Math.floor(t / 5) % 2].forEach(f => tono(f, f * 1.002, 5, 0.04, 0, 'triangle'));   // ambiente suave
    if (cada(0.8, 53, 56)) { tono(65, 40, 0.25, 0.6); tono(60, 38, 0.25, 0.4, 0.22); }                 // latidos al asomarse
    if (cruza(56)) { tono(1800, 700, 0.25, 0.3, 0, 'triangle'); chapoteo(0.3, 4000, 0.4); }             // resbalón
    if (cruza(57.2)) { tono(900, 70, 5, 0.3); tono(300, 45, 5.5, 0.25, 0, 'sawtooth'); chapoteo(3, 600, 0.6); }   // caída
  }

  // ---------- Cámaras ----------
  const TOMAS = [
    {n: 'Bajo el agua', f: (p, t) => [[6 - t * 0.3, p.y + 4, 11], [0, p.y + 2.5, p.z]]},
    {n: 'Desde abajo', f: p => [[2, p.y - 5, 7], [0, p.y + 4, p.z]]},
    {n: 'Emergiendo', f: p => [[4, 2.4, p.z + 10], [0, 0.6, p.z]]},
    {n: 'Descubriendo', f: (p, t) => { const a = PI + (t - 10) * 0.28; return [[Math.sin(a) * 9, 4.2, p.z + Math.cos(a) * 9], [0, 1.4, p.z + 2]]; }},
    {n: 'Nado de lado', f: p => [[10, 4, p.z + 4], [0, 0.3, p.z + 3]]},
    {n: 'Detrás', f: p => [[2.5, p.y + 8, p.z - 12], [0, p.y + 3, p.z + 8]]},
    {n: 'De frente', f: p => [[3, p.y + 5, p.z + 12], [0, p.y + 3, p.z]]},
    {n: 'Sala amplia', f: p => [[-15, 11, p.z - 22], [2, 2, p.z + 4]]},
    {n: 'Desde arriba', f: p => [[0, 10.5, p.z - 0.5], [0, 0, p.z + 1]]},
    {n: 'Siguiendo', f: (p, t) => [[Math.sin(t * 0.5) * 2.5, 6.5, p.z - 11], [0, 4, p.z + 8]]},
    {n: 'Rostro caminando', f: p => [[-2, 5, p.z + 8], [0, 4, p.z]]},
    {n: 'Lado del puente', f: p => [[6.5, 4.5, p.z + 3], [0, 3, p.z + 1]]},
    {n: 'Recorrido alto', f: p => [[-2, 9.5, p.z - 14], [0, 1, p.z + 12]]},
    {n: 'Primera persona', fov: 74, f: (p, t) => { const paso = t < 52 ? Math.abs(Math.sin(t * 7.5)) * 0.14 : 0, mira = Math.sin(t * 0.9) * 0.5;
      return [[0, 4.2 + paso, p.z + 0.5], [Math.sin(mira) * 10, 3.5 + Math.sin(t * 0.6) * 0.8, p.z + Math.cos(mira) * 10]]; }},
    // cámaras en trípode: lejanas, con lente largo, siguiendo a KD con la mirada
    {n: 'Cine lejana de frente', fov: 24, fija: true, f: (p, t) => [[2.6 - (t - 35) * 0.12, 2.4 + (t - 35) * 0.12, 136], [p.x * 0.7, 3, p.z]]},
    {n: 'Borde', fov: 42, fija: true, f: (p, t) => [[7 - (t - 53) * 0.3, 5, 186], [0, 1.6, 175]]},
    {n: 'Mirando al abismo', fov: 66, fija: true, f: (p, t) => [[0.4, 7.4 - (t - 54.8) * 0.3, 172.6], [0, -16, 188]]},
    {n: 'Caída desde arriba', fov: 55, fija: true, f: p => [[0.5, 6, 176.3], [p.x, p.y + 1.5, p.z]]},
    {n: 'Caída desde abajo', fov: 50, fija: true, f: (p, t) => [[4, -46, 190], [p.x, p.y + 2, p.z]]},
    {n: 'Cine lejana desde atrás', fov: 25, fija: true, f: (p, t) => [[-3 + (t - 44) * 0.2, 7.8, 100 + (t - 44) * 3], [p.x * 0.7, 3, p.z]]}
  ];
  const CORTES = [[0, 0], [4.5, 1], [7.5, 2], [10, 3], [14, 7], [16, 4], [18.3, 8], [20.3, 6], [22, 11], [25.2, 9], [27, 13], [35, 14], [41, 10], [44, 'Cine lejana desde atrás'], [50.5, 9],
    [53, 'Borde'], [54.6, 'Mirando al abismo'], [56, 'Borde'], [57.4, 'Caída desde arriba'], [59.8, 'Caída desde abajo']];

  KD.scenes.poolrooms = {
    title: 'Poolrooms',
    duration: DUR,
    background: 0xbfeee6,
    fog: [30, 130],
    ownBackground: true, hideFloor: true, pop: false, sway: 0,
    fields: [{id: 'letrero', label: 'Letrero', value: 'KROM DIGITAL'}],
    toggles: [{id: 'sonido', label: 'Sonido', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [{at: 0, gesture: 'poolrooms', dur: 100000}],

    setup(S) {
      ST = {S, previo: 0};
      S.camera.near = 0.1; S.camera.far = 300; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0xd8fff6); L.amb.intensity = 0.65; L.key.color.set(0xffffff); L.key.intensity = 0.55; L.key.position.set(4, 14, 6); L.back.intensity = 0.3; L.rim.intensity = 0.4;
      const mundo = new THREE.Group(); S.props.add(mundo); construir(mundo);
      S.renderer.shadowMap.enabled = true; S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      L.key.intensity = 0;
      const sol = new THREE.DirectionalLight(0xfff8ea, 0.7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05;
      Object.assign(sol.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90}); sol.shadow.camera.updateProjectionMatrix();
      S.props.add(sol, sol.target); ST.sol = sol;
      mundo.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.transparent) return; o.receiveShadow = true; o.castShadow = o.position.y < 12; o.material.needsUpdate = true; });
      const texto = String(KD.fields.get(S.sceneName, this.fields[0])).trim();
      if (texto) put(mundo, new THREE.PlaneGeometry(14, 2.3), new THREE.MeshBasicMaterial({map: lienzo(512, 84, g => { g.fillStyle = '#070914'; g.fillRect(0, 0, 512, 84); g.fillStyle = '#fff'; g.font = '900 48px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 256, 45, 480); })}), 0, 9, 211.6).rotation.y = PI;
      const capa = (color, orden) => { const m = put(S.props, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color, transparent: true, depthTest: false, depthWrite: false, fog: false})); m.renderOrder = orden; m.frustumCulled = false; return m; };
      ST.azul = capa(0x0a7f98, 20); ST.blanco = capa(0xffffff, 21);
    },

    update(t, S) {
      if (!ST) return;
      const p = lugar(t), P = ST.agua.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), d = Math.hypot(x, -y - 7 - p.z), golpe = t > 8.3 ? Math.exp(-(t - 8.3) * 0.8) * Math.sin(d * 2 - (t - 8.3) * 9) * 0.45 * Math.exp(-d * 0.15) : 0;
        P.setZ(i, ola(x, -7 - y, t) + golpe); }
      P.needsUpdate = true; ST.agua.geometry.computeVertexNormals();
      const Q = ST.agua2.geometry.attributes.position;
      for (let i = 0; i < Q.count; i++) Q.setZ(i, ola(Q.getX(i), 117 - Q.getY(i), t));
      Q.needsUpdate = true; ST.agua2.geometry.computeVertexNormals(); ST.rizo.offset.set(t * 0.03, t * 0.055); ST.chorro.offset.y = t * 1.4;
      ST.patos.forEach((g, i) => { g.position.y = 0.25 + Math.sin(t * 2 + i) * 0.1; g.rotation.y = t * 0.25 * (i % 2 ? 1 : -1) + i; });
      ST.sol.position.set(p.x + 11, p.y + 30, p.z + 9); ST.sol.target.position.set(p.x, p.y + 1, p.z);      // las sombras siguen a KD
      ST.caus.offset.set(Math.sin(t * 0.4) * 0.12, t * 0.03);
      ST.flotan.forEach((m, i) => { m.position.y = 0.25 + Math.sin(t * 1.7 + i * 2) * 0.15; m.rotation.z = t * 0.15 * (i % 2 ? 1 : -1); });
      ST.ondas.forEach((o, i) => { const e = (t * 0.8 + i / 3) % 1; o.visible = (t > 8.5 && t < 21.5) || p.nada > 0.6; o.position.x = p.x; o.position.z = p.z + (t > 14 && t < 20 ? 2.5 - e * 3 : 0); o.scale.set(1.2 + e * 4, 1.2 + e * 4, 1); o.material.opacity = 0.55 * (1 - e); });
      const B = ST.burbujas.geometry.attributes.position;
      for (let i = 0; i < B.count; i++) { const y = p.y + ((azar(i) * 9 + t * (2 + azar(i + 1) * 2)) % 9); B.setXYZ(i, (azar(i + 2) - 0.5) * 5 + Math.sin(t * 3 + i) * 0.2, t < 9.5 ? Math.min(y, -0.15) : -99, (azar(i + 3) - 0.5) * 4); }
      B.needsUpdate = true;
      const G = ST.salpica.geometry.attributes.position;
      for (let i = 0; i < G.count; i++) {
        const nada = (t > 14.5 && t < 20) || p.nada > 0.6, e = nada ? (t * 1.6 + azar(i)) % 1 * 0.7 : t - 8.3, a = i * 2.4, v = 1 + azar(i) * (nada ? 1.5 : 4);
        const y = (nada ? 3 : 5 + azar(i + 1) * 6) * e - 9 * e * e;
        if (e < 0 || y < 0) G.setXYZ(i, 0, -99, 0); else G.setXYZ(i, p.x + Math.cos(a) * v * e, y, p.z + (nada ? (i % 2 ? 4 : -1) : 0) + Math.sin(a) * v * e);
      }
      if (t > 21 && t < 26.5) for (let i = 0; i < 90; i++) { const e = (t * 1.3 + azar(i)) % 1, a = i * 2.4, moja = 1 - suave(24.5, 26.5, t);
        if (azar(i + 7) < moja) G.setXYZ(i, p.x + Math.cos(a) * (0.6 + azar(i + 1) * 0.7), p.y + 3.2 * (1 - e * e), p.z + Math.sin(a) * 0.6); }
      G.needsUpdate = true;
      if (S.on('sonido') && t > ST.previo && t - ST.previo < 0.5) sonidos(t, ST.previo);
      ST.previo = t;
    },

    camera(t, cam, S) {
      if (!ST) return;
      const sel = S.opt('camara') || 'auto';
      let n = 0;
      if (sel === 'auto') CORTES.forEach(([a, i]) => { if (t >= a) n = typeof i === 'string' ? TOMAS.findIndex(c => c.n === i) : i; }); else n = +sel;
      const p = lugar(t), h = t < 25 ? 0 : rumbo(t, 1.1) * suave(25, 27, t);
      const girar = v => { const x = v[0], z = v[2] === undefined ? 0 : v[2] - p.z; return [p.x + x * Math.cos(h) + z * Math.sin(h), v[1], p.z - x * Math.sin(h) + z * Math.cos(h)]; };
      const toma = TOMAS[n].f(p, t), [pos, mira] = TOMAS[n].fija ? toma : toma.map(girar);
      cam.up.set(0, 1, 0); cam.fov = (TOMAS[n].fov || 55) * (cam.aspect < 1 ? 1.22 : 1); cam.updateProjectionMatrix();
      cam.position.set(...pos); cam.lookAt(...mira); cam.updateMatrixWorld(); S.rig.head.visible = TOMAS[n].n !== 'Primera persona';
      const alto = 2 * Math.tan(cam.fov * PI / 360);
      const poner = (m, op) => { m.visible = op > 0.01; m.material.opacity = op; m.position.set(0, 0, -1).applyMatrix4(cam.matrixWorld); m.quaternion.copy(cam.quaternion); m.scale.set(alto * cam.aspect, alto, 1); };
      poner(ST.azul, cam.position.y < 0 ? 0.28 + 0.3 * lim(-cam.position.y / 16) : 0);        // tinte bajo el agua
      ST.blanco.material.color.set(t > 30 ? 0x000000 : 0xffffff); poner(ST.blanco, Math.max(1 - suave(0, 1.6, t), suave(DUR - 2.6, DUR - 0.4, t)));                   // llega desde la luz de la puerta
    }
  };
})();