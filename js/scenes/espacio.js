// ESCENA: KD flotando en el espacio.
//
//  · Traje espacial: casco de cristal con reflejo, collarín, mochila con tanques, propulsores y luces, panel en el cinturón.
//  · Gravedad cero: KD deriva y gira con propulsores (RCS) que sueltan gas y lo empujan de verdad (impulso + giro).
//  · Cuerda de seguridad: una soga con física (Verlet) que va de la mochila a la estación y se ondula con cada movimiento.
//  · Objetos flotando con colisiones elásticas entre sí y contra KD: taza, llave, tableta, pluma, monedas KD y gotas de agua.
//  · Mundo: Tierra con continentes, nubes, luces de ciudad y atmósfera; luna con cráteres; Sol con destello; Vía Láctea,
//    nebulosas, estrellas que titilan, cometas, polvo espacial, campo de asteroides y una estación espacial con paneles solares.
//  · 11 cámaras, con cortes automáticos.
(function () {
  const ROJO = KD.config.TIE, ROJO_S = '#d6202f', TAU = Math.PI * 2;
  const E = KD.espacio = {sx: 0, sy: 0, sz: 0};             // giros extra que el gesto "flotar" suma al cuerpo (los mueven los propulsores)
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const _v = V3(), _w = V3(), _q = new THREE.Quaternion(), _Y = V3(0, 1, 0), _d = new THREE.Object3D();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Utilidades ----------
  const mat = (c, m = 0.2, r = 0.7) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r});
  const glow = (c, op) => new THREE.MeshBasicMaterial(op ? {color: c, transparent: true, opacity: op} : {color: c});
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (padre, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); padre.add(o); return o; };
  const semillado = s => { let a = s; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  let ANI = 1;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tx = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; return t; };
  const CACHE = {}; const una = (k, fn) => CACHE[k] || (CACHE[k] = fn());          // las texturas pesadas se dibujan una sola vez

  const texBrillo = () => una('brillo', () => { const c = cv(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tx(c); });
  const HALOS = {};
  const halo = (color, size, op = 0.9) => {                    // destello de luz que siempre mira a la cámara
    const k = color + '|' + op;
    HALOS[k] = HALOS[k] || new THREE.SpriteMaterial({map: texBrillo(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    const s = new THREE.Sprite(HALOS[k]); s.scale.set(size, size, 1); return s;
  };

  // Ruido 3D (para continentes y nubes sin costuras en la esfera)
  const hash3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v), L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
  };
  const fbm = (x, y, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2; a *= 0.5; } return s; };

  // ---------- Texturas ----------
  function texTierra() {               // devuelve {dia, noche, nubes}: océanos, continentes, hielo polar, luces de ciudad y nubes
    const W = 1024, H = 512, cD = cv(W, H), cN = cv(W, H), cC = cv(512, 256), gD = cD.getContext('2d'), gN = cN.getContext('2d'), gC = cC.getContext('2d');
    const iD = gD.createImageData(W, H), iN = gN.createImageData(W, H), iC = gC.createImageData(512, 256), r = semillado(3);
    for (let y = 0; y < H; y++) {
      const lat = (0.5 - y / H) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < W; x++) {
        const lon = x / W * TAU, X = cl * Math.cos(lon), Z = cl * Math.sin(lon), k = (y * W + x) * 4;
        const e = fbm(X * 2.2 + 3.1, Y * 2.2, Z * 2.2, 5), hielo = Math.abs(Y) > 0.86 + (e - 0.5) * 0.15;
        let R, G, Bc, luz = 0;
        if (hielo) { R = 238; G = 243; Bc = 250; }
        else if (e > 0.52) {
          const m = fbm(X * 3 + 9, Y * 3, Z * 3, 3), alto = clamp((e - 0.62) * 6, 0, 1);
          if (m < 0.44 && Math.abs(Y) < 0.6) { R = 178; G = 150; Bc = 98; } else { R = 38; G = 96; Bc = 52; }          // desierto o bosque
          R += alto * 70; G += alto * 55; Bc += alto * 50;                                                              // montañas
          const p = fbm(X * 18 + 5, Y * 18, Z * 18, 2); if (p > 0.6 && r() < 0.55) luz = 140 + (p - 0.6) * 600;       // ciudades
        } else { const d = clamp((0.52 - e) * 4, 0, 1); R = 20 - d * 14; G = 82 - d * 58; Bc = 160 - d * 90; }          // océano: más oscuro donde es profundo
        iD.data[k] = R; iD.data[k + 1] = G; iD.data[k + 2] = Bc; iD.data[k + 3] = 255;
        iN.data[k] = clamp(luz, 0, 255); iN.data[k + 1] = clamp(luz * 0.78, 0, 255); iN.data[k + 2] = clamp(luz * 0.42, 0, 255); iN.data[k + 3] = 255;
      }
    }
    for (let y = 0; y < 256; y++) { const lat = (0.5 - y / 256) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < 512; x++) { const lon = x / 512 * TAU, k = (y * 512 + x) * 4, n = fbm(cl * Math.cos(lon) * 3.2 + 7, Y * 4.4, cl * Math.sin(lon) * 3.2 + 2, 5);
        iC.data[k] = iC.data[k + 1] = iC.data[k + 2] = 255; iC.data[k + 3] = clamp((n - 0.5) * 3.4, 0, 1) * 235; } }
    gD.putImageData(iD, 0, 0); gN.putImageData(iN, 0, 0); gC.putImageData(iC, 0, 0);
    return {dia: tx(cD), noche: tx(cN), nubes: tx(cC)};
  }
  function texLuna() {                 // cráteres con borde claro
    const r = semillado(12), c = cv(1024, 512), g = c.getContext('2d'); g.fillStyle = '#8a8a90'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 4000; i++) { const v = 100 + r() * 70; g.fillStyle = `rgba(${v},${v},${v + 4},0.35)`; g.fillRect(r() * 1024, r() * 512, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 160; i++) { const x = r() * 1024, y = r() * 512, rd = 4 + r() * r() * 46, f = g.createRadialGradient(x, y, rd * 0.2, x, y, rd);
      f.addColorStop(0, 'rgba(40,40,46,0.75)'); f.addColorStop(0.8, 'rgba(60,60,66,0.4)'); f.addColorStop(0.92, 'rgba(210,210,216,0.5)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.beginPath(); g.arc(x, y, rd, 0, TAU); g.fill(); }
    return tx(c);
  }
  function texVia() {                  // fondo de cielo: Vía Láctea con gas de colores y miles de estrellas
    const r = semillado(41), c = cv(2048, 1024), g = c.getContext('2d'); g.fillStyle = '#01020a'; g.fillRect(0, 0, 2048, 1024);
    const banda = x => 512 + Math.sin(x / 2048 * TAU) * 170, pal = ['70,45,120', '25,65,130', '130,35,75', '35,100,120', '100,80,45'];
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 280; i++) { const x = r() * 2048, y = banda(x) + (r() - 0.5) * r() * 440, rd = 60 + r() * 200, col = pal[Math.floor(r() * pal.length)], f = g.createRadialGradient(x, y, 0, x, y, rd);
      f.addColorStop(0, `rgba(${col},0.085)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(x - rd, y - rd, rd * 2, rd * 2); }
    for (let i = 0; i < 10000; i++) { const x = r() * 2048, y = clamp(banda(x) + (r() - 0.5) * (r() < 0.72 ? 200 : 1000), 0, 1023), b = Math.pow(r(), 3), s = 0.6 + b * 1.7;
      g.fillStyle = `rgba(255,${240 + Math.floor(r() * 15)},${220 + Math.floor(r() * 35)},${0.12 + 0.88 * b})`; g.fillRect(x, y, s, s); }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,0.28)';                                       // vetas de polvo oscuro
    for (let i = 0; i < 40; i++) { const x = r() * 2048, y = banda(x) + (r() - 0.5) * 200; g.beginPath(); g.ellipse(x, y, 40 + r() * 130, 8 + r() * 22, r() * 3, 0, TAU); g.fill(); }
    return tx(c);
  }
  function texNube(seed, col) {        // mancha de gas para las nebulosas (sprites grandes y suaves)
    const r = semillado(seed), c = cv(256, 256), g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() * 80, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, rd = 25 + r() * 60, f = g.createRadialGradient(x, y, 0, x, y, rd);
      f.addColorStop(0, `rgba(${col},0.14)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(0, 0, 256, 256); }
    return tx(c);
  }
  function texSol() {                  // destello del Sol con rayos
    const c = cv(512, 512), g = c.getContext('2d'), f = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.08, 'rgba(255,248,220,0.95)'); f.addColorStop(0.25, 'rgba(255,200,120,0.35)'); f.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = f; g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { g.save(); g.translate(256, 256); g.rotate(i * Math.PI / 3 + 0.2); const l = g.createLinearGradient(0, 0, 250, 0); l.addColorStop(0, 'rgba(255,240,200,0.55)'); l.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = l; g.beginPath(); g.moveTo(0, -4); g.lineTo(250, 0); g.lineTo(0, 4); g.closePath(); g.fill(); g.rotate(Math.PI); g.fill(); g.restore(); }
    return tx(c);
  }
  function texCola() {                 // estela de cometa
    const c = cv(256, 32), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 256, 0); f.addColorStop(0, 'rgba(160,200,255,0)'); f.addColorStop(0.7, 'rgba(190,220,255,0.35)'); f.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = f; g.fillRect(0, 0, 256, 32); g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, 32); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 256, 32);
    return tx(c);
  }
  function texPanel() {                // celdas solares
    const c = cv(256, 512), g = c.getContext('2d'); g.fillStyle = '#10265a'; g.fillRect(0, 0, 256, 512);
    const f = g.createLinearGradient(0, 0, 256, 512); f.addColorStop(0, 'rgba(90,140,255,0.35)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 512);
    g.strokeStyle = '#c9a84a'; g.lineWidth = 2; for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); } for (let y = 0; y <= 512; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.lineWidth = 6; g.strokeRect(0, 0, 256, 512); return tx(c);
  }

  // ---------- Partículas simples (sin aire: en el vacío no se frenan) ----------
  function puntos(max, size, op, color) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), vel = new Float32Array(max * 3), vida = new Float32Array(max), vida0 = new Float32Array(max);
    for (let i = 0; i < max; i++) pos[i * 3 + 1] = -1e4;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({size, vertexColors: true, map: texBrillo(), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
    pts.frustumCulled = false; let n = 0;
    return {pts, pos, vel, vida, vida0, col, geo, max,
      spawn(p, v, life) { const i = n, k = i * 3; n = (n + 1) % max; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; vel[k] = v.x; vel[k + 1] = v.y; vel[k + 2] = v.z; vida[i] = vida0[i] = life; },
      step(dt) { for (let i = 0; i < max; i++) { if (vida[i] <= 0) continue; const k = i * 3; vida[i] -= dt;
        if (vida[i] <= 0) { pos[k + 1] = -1e4; col[k] = col[k + 1] = col[k + 2] = 0; continue; }
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        const f = vida[i] / vida0[i]; col[k] = color[0] * f; col[k + 1] = color[1] * f; col[k + 2] = color[2] * f; }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; },
      limpiar() { vida.fill(0); for (let i = 0; i < max; i++) { pos[i * 3 + 1] = -1e4; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; } }};
  }

  // ---------- Traje de KD ----------
  function trajeDeKD(rig, faros) {
    const gris = mat(0xc9ced8, 0.6, 0.4), blanco = mat(0xf2f2f2, 0.2, 0.5), oscuro = mat(0x20242d, 0.5, 0.5), cromo = mat(0xd7dbe0, 0.9, 0.25);
    // casco de cristal con aro, luces y reflejo
    const cristal = new THREE.MeshStandardMaterial({color: 0xbfe0ff, metalness: 0.95, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false});
    const bola = put(rig.head, new THREE.SphereGeometry(1.38, 48, 32), cristal, 0, 0, 0); rig.extras.push(bola);
    const aro = put(rig.head, new THREE.TorusGeometry(0.98, 0.13, 12, 48), cromo, 0, -1.12, 0); aro.rotation.x = Math.PI / 2; rig.extras.push(aro);
    [-1, 1].forEach(s => { const l = put(rig.head, new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12), glow(0xffffff), s * 1.3, 0.1, 0.35); l.rotation.z = Math.PI / 2; rig.extras.push(l);
                           const h = halo(0xffffff, 1.3, 0.8); h.position.set(s * 1.38, 0.1, 0.35); rig.head.add(h); rig.extras.push(h); });
    const ref = halo(0xffffff, 0.9, 0.5); ref.position.set(0.55, 0.75, 1.2); rig.head.add(ref); rig.extras.push(ref);       // brillo del cristal
    // collarín
    const col = put(rig.root, new THREE.CylinderGeometry(0.5, 0.58, 0.28, 24), cromo, 0, 2.98, 0); rig.extras.push(col);
    const bnd = put(rig.root, new THREE.TorusGeometry(0.55, 0.05, 8, 24), glow(ROJO), 0, 2.86, 0); bnd.rotation.x = Math.PI / 2; rig.extras.push(bnd);
    // mochila de soporte vital (en la espalda: z negativo)
    const mochila = new THREE.Group(); mochila.position.set(0, 2.25, -0.78); rig.attach(rig.root, mochila);
    put(mochila, B(1.25, 1.6, 0.55), gris, 0, 0, 0); put(mochila, B(1.3, 0.12, 0.6), oscuro, 0, 0.5, 0); put(mochila, B(0.9, 0.5, 0.1), oscuro, 0, -0.15, -0.3);
    [-1, 1].forEach(s => { put(mochila, new THREE.CylinderGeometry(0.2, 0.2, 1.35, 20), blanco, s * 0.36, 0.05, -0.42); put(mochila, new THREE.TorusGeometry(0.2, 0.03, 8, 20), glow(ROJO), s * 0.36, 0.5, -0.42).rotation.x = Math.PI / 2;
                           put(mochila, new THREE.SphereGeometry(0.2, 16, 10, 0, TAU, 0, Math.PI / 2), blanco, s * 0.36, 0.72, -0.42); });
    put(mochila, B(1.1, 0.06, 0.04), glow(ROJO), 0, 0.82, 0.29);
    const leds = [[0xff2a3a, -0.4], [0x3aff7a, -0.2], [0x3a9bff, 0]].map(([c, x]) => { const m = glow(c); put(mochila, new THREE.SphereGeometry(0.05, 8, 6), m, x, -0.1, -0.33); return m; });
    // propulsores: 4 toberas en las esquinas (de aquí sale el gas)
    const toberas = [[-0.62, 0.78], [0.62, 0.78], [-0.62, -0.72], [0.62, -0.72]].map(([x, y]) => { const sx = Math.sign(x), sy = Math.sign(y), d = _v.set(sx * 0.7, sy * 0.5, -0.5).normalize().clone();
      const t = put(mochila, new THREE.ConeGeometry(0.1, 0.22, 12, 1, true), oscuro, x + sx * 0.08, y + sy * 0.06, -0.12); t.quaternion.setFromUnitVectors(_Y, d); t.material.side = THREE.DoubleSide;
      return {p: V3(x + sx * 0.14, y + sy * 0.1, -0.12), d}; });
    const bastidor = put(mochila, new THREE.TorusGeometry(0.1, 0.025, 8, 14), cromo, 0, -0.78, -0.12);                // anclaje de la cuerda
    // panel de control en el cinturón
    const panel = new THREE.Group(); panel.position.set(-0.45, 1.55, 0.44); rig.attach(rig.root, panel);
    put(panel, B(0.5, 0.34, 0.06), oscuro, 0, 0, 0); put(panel, B(0.3, 0.14, 0.02), glow(0x3aff7a, 0.8), -0.06, 0.05, 0.04);
    [[0xff2a3a, 0.14], [0xffc83a, 0.2]].forEach(([c, x]) => put(panel, new THREE.SphereGeometry(0.03, 8, 6), glow(c), x, -0.07, 0.04));
    const anclaje = new THREE.Object3D(); anclaje.position.set(0, -0.78, -0.2); mochila.add(anclaje);
    return {leds, toberas, mochila, anclaje};
  }

  // ---------- Estación espacial ----------
  function estacion(panelTex) {
    const g = new THREE.Group(), blanco = mat(0xe4e8ee, 0.4, 0.5), gris = mat(0x8a909c, 0.7, 0.4), oro = mat(0xd4af37, 0.85, 0.3), oscuro = mat(0x20242d, 0.5, 0.5), rojoM = mat(ROJO, 0.4, 0.4), cromo = mat(0xd7dbe0, 0.9, 0.25);
    const cil = (r, l, m, x, y, z, eje) => { const geo = new THREE.CylinderGeometry(r, r, l, 28); if (eje === 'x') geo.rotateZ(Math.PI / 2); else if (eje === 'z') geo.rotateX(Math.PI / 2); return put(g, geo, m, x, y, z); };
    put(g, B(38, 0.7, 0.7), gris, 0, 0, 0);                                                         // armazón principal
    cil(1.6, 12, blanco, 0, 0, 0, 'z'); cil(1.4, 9, blanco, 0, 0, 3.2, 'x'); cil(1.4, 7, blanco, 0, 0, -3.2, 'x');       // módulos
    [-6, 6].forEach(z => put(g, new THREE.SphereGeometry(1.75, 24, 16), blanco, 0, 0, z));
    [-3, 3].forEach(z => { const t = put(g, new THREE.TorusGeometry(1.64, 0.09, 8, 28), oro, 0, 0, z); });
    const cup = put(g, new THREE.SphereGeometry(0.95, 20, 14), mat(0x9fd0ff, 0.9, 0.1), 0, -1.9, 0);                    // cúpula de cristal
    [-1, 1].forEach(s => { put(g, B(0.05, 0.32, 2.2), glow(0xffe2b8), s * 1.62, 0.5, 0.6); put(g, B(2.4, 0.3, 0.05), glow(0xffe2b8), s * 3.2, 0.4, 4.1); });  // ventanas
    // cápsula KD acoplada
    cil(1.1, 3.4, rojoM, 0, 0, -8.4, 'z'); const nariz = new THREE.ConeGeometry(1.1, 1.7, 24); nariz.rotateX(-Math.PI / 2); put(g, nariz, blanco, 0, 0, -10.9);
    put(g, new THREE.TorusGeometry(1.12, 0.1, 8, 28), blanco, 0, 0, -8.4); put(g, new THREE.SphereGeometry(0.35, 12, 10), glow(0x9fd0ff, 0.9), 0, 0.85, -9.4);
    // alas solares que giran siguiendo al Sol
    const alas = [-16, -10.5, 10.5, 16].map(x => { const w = new THREE.Group(); w.position.set(x, 0, 0);
      const pm = new THREE.MeshStandardMaterial({map: panelTex, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide, emissive: 0x0a1a44, emissiveIntensity: 0.6});
      [-1, 1].forEach(s => { put(w, new THREE.PlaneGeometry(4.8, 13.5), pm, 0, s * 8.2, 0); put(w, B(0.2, 1.6, 0.2), gris, 0, s * 0.9, 0); }); g.add(w); return w; });
    [-6.5, 6.5].forEach(x => put(g, B(6, 0.08, 3.2), blanco, x, 3.4, 0).rotation.x = 0.3);          // radiadores
    const dish = new THREE.Group(); dish.position.set(3.2, 2.2, 5); g.add(dish); put(dish, new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8), gris, 0, 0.7, 0);
    put(dish, new THREE.SphereGeometry(1.2, 24, 12, 0, TAU, 0, Math.PI / 2), blanco, 0, 1.5, 0).rotation.x = 0.5;
    const balizas = [[-18.8, 0, 0, 0xff2a3a], [18.8, 0, 0, 0x3aff7a], [0, 2.2, -11.5, 0xffffff], [0, 0, 6.2, 0xff2a3a]].map(([x, y, z, c]) => {
      const m = glow(c); put(g, new THREE.SphereGeometry(0.22, 8, 6), m, x, y, z); const h = halo(c, 5, 0.9); h.position.set(x, y, z); g.add(h); return {m, h}; });
    const ancla = new THREE.Object3D(); ancla.position.set(1.7, 1.75, 4.2); g.add(ancla);              // pasamanos donde se amarra la cuerda
    put(g, new THREE.TorusGeometry(0.22, 0.04, 8, 16), cromo, 1.7, 1.75, 4.2);
    return {g, alas, dish, balizas, ancla};
  }

  // ---------- Objetos que flotan ----------
  function objetos(S) {
    const lista = [], r = semillado(77), agua = new THREE.MeshStandardMaterial({color: 0x8fc8ff, metalness: 0.15, roughness: 0.02, transparent: true, opacity: 0.58});
    const rojo = mat(ROJO, 0.3, 0.4), gris = mat(0x9aa0a8, 0.8, 0.35), negro = mat(0x0e0f14, 0.5, 0.35), blanco = mat(0xf2f2f2, 0.1, 0.5);
    const add = (m, rad) => { lista.push({m, r: rad, mass: rad * rad * rad, p: V3(), v: V3(), w: V3()}); S.props.add(m); };
    { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.22, 0.18, 0.34, 24), rojo, 0, 0, 0); put(g, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24), mat(0x3a1c10, 0, 0.3), 0, 0.16, 0);
      const a = new THREE.TorusGeometry(0.11, 0.03, 8, 16, Math.PI); a.rotateZ(-Math.PI / 2); put(g, a, rojo, 0.24, 0, 0); add(g, 0.4); }                                  // taza
    { const g = new THREE.Group(); put(g, B(0.9, 0.12, 0.06), gris, 0, 0, 0); put(g, new THREE.TorusGeometry(0.15, 0.05, 8, 16), gris, 0.55, 0, 0); put(g, B(0.2, 0.2, 0.06), gris, -0.52, 0, 0); add(g, 0.6); }   // llave
    { const g = new THREE.Group(); put(g, B(0.7, 0.04, 0.5), negro, 0, 0, 0); const p = put(g, new THREE.PlaneGeometry(0.62, 0.42), glow(0x7fb2ff), 0, 0.022, 0); p.rotation.x = -Math.PI / 2; add(g, 0.45); }   // tableta
    { const g = new THREE.Group(), cu = new THREE.CylinderGeometry(0.035, 0.035, 0.55, 12); cu.rotateZ(Math.PI / 2); put(g, cu, blanco, 0, 0, 0);
      const tp = new THREE.CylinderGeometry(0.037, 0.037, 0.14, 12); tp.rotateZ(Math.PI / 2); put(g, tp, rojo, 0.2, 0, 0); const pt = new THREE.ConeGeometry(0.035, 0.08, 10); pt.rotateZ(Math.PI / 2); put(g, pt, negro, -0.31, 0, 0); add(g, 0.3); }   // pluma
    [0.12, 0.18, 0.25, 0.16, 0.3].forEach(rd => { const g = new THREE.Group(); put(g, new THREE.SphereGeometry(rd, 24, 16), agua, 0, 0, 0); put(g, new THREE.SphereGeometry(rd * 0.18, 8, 6), glow(0xffffff, 0.9), rd * 0.4, rd * 0.4, rd * 0.5); add(g, rd * 1.1); });  // gotas de agua
    [0, 1].forEach(() => { const g = new THREE.Group(), d = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32); d.rotateX(Math.PI / 2); put(g, d, mat(0x050507, 0.6, 0.2), 0, 0, 0);
      put(g, new THREE.TorusGeometry(0.28, 0.03, 8, 32), glow(ROJO), 0, 0, 0.03); const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, 0.08, 0.03); g.add(kd); add(g, 0.34); });                     // monedas KD
    lista.forEach(o => { let d; do { o.p.set((r() - 0.5) * 16, 2.6 + (r() - 0.5) * 10, (r() - 0.5) * 16); d = o.p.distanceTo(V3(0, 2.6, 0)); } while (d < 3.6 || d > 8.5);
      o.v.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9); o.w.set((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3); o.m.position.copy(o.p); o.m.quaternion.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); });
    return lista;
  }

  // ---------- Cámaras ----------
  // Cada toma coloca la cámara (c) en el instante t. KD está cerca de (0, 2.6, 0) y mira hacia +z. `centro` sigue su deriva.
  let centro = V3(0, 2.6, 0);
  const ESTACION = V3(36, 14, -55), TIERRA = V3(-100, -105, -330);
  const TOMAS = {
    frontal:     (t, c) => { c.fov = 38; c.position.set(Math.sin(t * 0.3) * 1.5, centro.y + 0.8, 12.5); c.lookAt(centro.x, centro.y + 0.4, 0); },
    orbita:      (t, c) => { const a = t * 0.28; c.fov = 40; c.position.set(Math.sin(a) * 12, centro.y + 1.8 + Math.sin(t * 0.5), Math.cos(a) * 12); c.lookAt(centro); },
    casco:       (t, c) => { c.fov = 30; c.position.set(1.4 + Math.sin(t * 0.5) * 0.4, centro.y + 1.4, 3.8); c.lookAt(centro.x, centro.y + 1.35, centro.z + 0.1); },
    espalda:     (t, c) => { c.fov = 42; c.position.set(2.2 + Math.sin(t * 0.4) * 0.8, centro.y + 1.0, -7); c.lookAt(centro.x, centro.y + 0.2, centro.z - 0.3); },
    estacion:    (t, c) => { c.fov = 34; c.position.set(-2.4, centro.y + 1.0, 5.5 + Math.sin(t * 0.4)); c.lookAt(ESTACION.x * 0.8, ESTACION.y, ESTACION.z * 0.8); },
    planeta:     (t, c) => { c.fov = 55; c.position.set(5, 0.5, 7); c.lookAt(-70 + Math.sin(t * 0.3) * 8, -55, -260); },
    vertigo:     (t, c) => { const d = 7 + 7 * (0.5 + 0.5 * Math.sin(t * 0.5)); c.fov = 2 * Math.atan(3.6 / d) * 180 / Math.PI; c.position.set(0.5, centro.y + 0.5, d); c.lookAt(centro); },   // zoom vertigo: la cámara se aleja y el lente se cierra
    asteroides:  (t, c) => { c.fov = 60; c.position.set(-16 + 3 * Math.sin(t * 0.5), 3 + Math.sin(t * 0.4) * 2, -18 + 14 * Math.sin(t * 0.25)); c.lookAt(centro.x * 0.5, centro.y, centro.z - 8); },
    heroe:       (t, c) => { c.fov = 48; c.position.set(2.5, centro.y - 3.2, 8); c.lookAt(centro.x, centro.y + 1.3, 0); },
    visor:       (t, c) => { c.fov = 80; c.position.set(centro.x, centro.y + 1.4, centro.z + 0.5); c.lookAt(centro.x + Math.sin(t * 0.3) * 2, centro.y + 0.9 + Math.sin(t * 0.4) * 0.4, centro.z + 12); },
    cenital:     (t, c) => { c.fov = 48; c.position.set(Math.sin(t * 0.2) * 3, centro.y + 14, 4); c.up.set(0, 0, -1); c.lookAt(centro); }
  };
  const AUTO = [[0, 'frontal'], [3, 'casco'], [6, 'orbita'], [9, 'espalda'], [12, 'estacion'], [15, 'planeta'], [17.5, 'vertigo'], [20, 'asteroides'], [22.2, 'heroe']];
  const OPCIONES = [['auto', 'Automática (cortes)'], ['frontal', 'De frente'], ['orbita', 'Órbita'], ['casco', 'Primer plano del casco'], ['espalda', 'Mochila y cuerda'], ['estacion', 'Hacia la estación'],
                    ['planeta', 'Hacia la Tierra'], ['vertigo', 'Zoom vértigo'], ['asteroides', 'Entre asteroides'], ['heroe', 'Héroe (contrapicado)'], ['visor', 'Desde el visor'], ['cenital', 'Desde arriba']];

  // ---------- Estado de la simulación ----------
  const MANIOBRAS = [{t: 3.2, n: 0}, {t: 8.0, n: 3}, {t: 12.6, n: 1}, {t: 17.2, n: 2}, {t: 21.5, n: 0}];    // disparos de propulsores
  let mundo, tierra, nubes, luna, cielo, estr1, estr2, est, traje, flot, soga, cometas, polvo, gas, asteroides, rocas, sol, ultT, com, spin, label, label2, lucesBaliza;
  const NS = 26;

  function reiniciarSoga(a, b) {       // la soga empieza con holgura (arco) para que flote en curvas
    soga.p = []; soga.q = [];
    const dir = _v.copy(b).sub(a), L = dir.length(); const bow = V3(0.1, -0.7, 0.7).normalize().multiplyScalar(12.5);
    for (let i = 0; i < NS; i++) { const s = i / (NS - 1), p = a.clone().lerp(b, s).addScaledVector(bow, Math.sin(Math.PI * s)); soga.p.push(p); soga.q.push(p.clone()); }
    soga.largo = L * 1.11;
  }

  KD.scenes.espacio = {
    title: 'KD en el espacio',
    duration: 24,
    background: 0x02030a,
    fog: [1500, 3000],                 // el espacio no tiene neblina, esto solo evita el corte del fondo
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'marca', label: 'Título', value: 'KROM DIGITAL'}, {id: 'sub', label: 'Subtítulo', value: 'Más allá del límite', tone: 'plano'}],
    toggles: [{id: 'casco', label: 'Casco y mochila', value: true}, {id: 'cuerda', label: 'Cuerda de seguridad', value: true}, {id: 'estacion', label: 'Estación espacial', value: true}, {id: 'asteroides', label: 'Asteroides', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: OPCIONES}],
    timeline: [
      {at: 0.01, gesture: 'flotar', dur: 24},
      {at: 3.5, gesture: 'saludar', dur: 2.4},
      {at: 8.5, gesture: 'apuntar', dur: 2.6},
      {at: 12.5, gesture: 'asentir', dur: 1.6},
      {at: 15.5, gesture: 'senalar', dur: 2.4},
      {at: 20.0, gesture: 'saludar', dur: 2.5}
    ],

    setup(S) {
      ultT = 0; ANI = S.renderer.capabilities.getMaxAnisotropy();
      S.camera.near = 0.5; S.camera.far = 3200; S.camera.updateProjectionMatrix();
      const rig = S.rig; Object.assign(rig.base, {x: 0, y: 0, z: 0, yaw: 0, scale: 1});
      // luz: Sol duro desde atrás a la derecha, brillo azul de la Tierra desde abajo y un toque rojo de marca
      const Lz = S.lights; Lz.amb.color.set(0x5566aa); Lz.amb.intensity = 0.2; Lz.key.color.set(0xfff0d8); Lz.key.intensity = 2.2; Lz.key.position.set(8.5, 4.5, -3.5);
      Lz.back.intensity = 1.2; Lz.rim.intensity = 1.2;
      const sh = Lz.key.shadow.camera; Object.assign(sh, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60}); sh.updateProjectionMatrix();
      S.props.add(new THREE.HemisphereLight(0x0a0e1c, 0x2a5fff, 0.55));
      const fill = new THREE.DirectionalLight(0x6a86ff, 0.45); fill.position.set(-4, 2, 9); S.props.add(fill);

      mundo = new THREE.Group(); S.props.add(mundo);
      // ----- fondo: Vía Láctea, estrellas, nebulosas, Sol -----
      cielo = new THREE.Group(); mundo.add(cielo);
      put(cielo, new THREE.SphereGeometry(2000, 48, 24), new THREE.MeshBasicMaterial({map: una('via', texVia), side: THREE.BackSide, fog: false}), 0, 0, 0);
      const r = semillado(9), mk = (n, size, op, mapa) => { const pos = [], col = [], c = new THREE.Color();
        for (let i = 0; i < n; i++) { const a = r() * TAU, z = r() * 2 - 1, q = Math.sqrt(1 - z * z); pos.push(Math.cos(a) * q * 1500, z * 1500, Math.sin(a) * q * 1500);
          c.setHSL([0.6, 0.08, 0.12, 0.58][Math.floor(r() * 4)], 0.5 + r() * 0.4, 0.75 + r() * 0.2); col.push(c.r, c.g, c.b); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const m = new THREE.Points(g, new THREE.PointsMaterial(Object.assign({size, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, opacity: op}, mapa ? {map: texBrillo(), blending: THREE.AdditiveBlending, depthWrite: false} : {})));
        cielo.add(m); return m; };
      mk(2200, 1.6, 0.9, false); estr1 = mk(90, 5, 1, true); estr2 = mk(90, 5, 1, true);        // dos capas de estrellas brillantes que titilan por turnos
      [['255,90,120', 0.28], ['90,140,255', 0.3], ['190,90,255', 0.25], ['255,150,70', 0.2], ['70,220,200', 0.18], ['255,70,90', 0.22]].forEach(([c, op], i) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({map: una('neb' + i, () => texNube(50 + i, c)), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
        const a = i * 1.1 + 0.4; s.scale.set(900, 900, 1); s.position.set(Math.cos(a) * 1100, -150 + Math.sin(i * 2.3) * 420, Math.sin(a) * 1100); cielo.add(s); });
      sol = new THREE.Group(); sol.position.set(850, 450, -350); mundo.add(sol);
      const s1 = new THREE.Sprite(new THREE.SpriteMaterial({map: una('sol', texSol), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); s1.scale.set(520, 520, 1); sol.add(s1);
      const s2 = halo(0xffd9a0, 900, 0.22); sol.add(s2);

      // ----- Tierra (continentes, noche con ciudades, nubes y atmósfera) -----
      const T = una('tierra', texTierra), RT = 95;
      tierra = new THREE.Mesh(new THREE.SphereGeometry(RT, 96, 64), new THREE.MeshStandardMaterial({map: T.dia, emissiveMap: T.noche, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.85, metalness: 0})); tierra.position.copy(TIERRA); mundo.add(tierra);
      nubes = new THREE.Mesh(new THREE.SphereGeometry(RT * 1.012, 96, 64), new THREE.MeshStandardMaterial({map: T.nubes, transparent: true, depthWrite: false, roughness: 1, metalness: 0})); nubes.position.copy(TIERRA); mundo.add(nubes);
      const atm = new THREE.Mesh(new THREE.SphereGeometry(RT * 1.14, 64, 48), new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0x4a8bff)}}, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
        vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vN; uniform vec3 c; void main(){ float i = pow(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 3.0); gl_FragColor = vec4(c, 1.0) * clamp(i, 0.0, 1.0); }'})); atm.position.copy(TIERRA); mundo.add(atm);
      const lt = una('luna', texLuna); luna = new THREE.Mesh(new THREE.SphereGeometry(12, 64, 48), new THREE.MeshStandardMaterial({map: lt, bumpMap: lt, bumpScale: 1.4, roughness: 1, metalness: 0})); luna.position.set(95, 48, -230); mundo.add(luna);

      // ----- estación espacial, con la cuerda amarrada -----
      est = null; soga = null; if (S.on('estacion')) { est = estacion(una('panel', texPanel)); est.g.position.copy(ESTACION); est.g.rotation.set(0.15, -0.6, 0.1); mundo.add(est.g); }

      // ----- campo de asteroides (instancias: 80 rocas con una sola llamada de dibujo) -----
      asteroides = null; if (S.on('asteroides')) {
        const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, ra = semillado(5);
        for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).normalize(); const f = 0.72 + fbm(_v.x * 2.5 + 4, _v.y * 2.5, _v.z * 2.5, 3) * 0.7; p.setXYZ(i, _v.x * f, _v.y * f * 0.85, _v.z * f); }
        geo.computeVertexNormals(); const n = 80;
        asteroides = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.95, metalness: 0.05, flatShading: true}), n); rocas = [];
        for (let i = 0; i < n; i++) { const d = 20 + ra() * 60, a = ra() * TAU, grande = ra() < 0.12;
          rocas.push({p: V3(Math.cos(a) * d, (ra() - 0.5) * 36 + 2, Math.sin(a) * d - 18), s: grande ? 5 + ra() * 8 : 0.5 + ra() * ra() * 3.5, ax: V3(ra() - 0.5, ra() - 0.5, ra() - 0.5).normalize(), w: (ra() - 0.5) * 0.6, a0: ra() * 6, v: V3((ra() - 0.5) * 0.5, (ra() - 0.5) * 0.3, (ra() - 0.5) * 0.5)});
          const g = 0.35 + ra() * 0.4; asteroides.setColorAt(i, new THREE.Color(g * 1.05, g * 0.95, g * 0.85)); }
        mundo.add(asteroides);
      }
      // ----- cometas -----
      cometas = [0, 1, 2].map(() => { const head = halo(0xcfe8ff, 9, 1), tail = new THREE.Sprite(new THREE.SpriteMaterial({map: una('cola', texCola), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); mundo.add(head, tail); return {head, tail}; });
      // ----- polvo espacial cerca de KD (da sensación de movimiento) y gas de los propulsores -----
      polvo = puntos(260, 0.16, 0.7, [0.8, 0.88, 1]); const rd = semillado(21);
      for (let i = 0; i < 260; i++) polvo.spawn(V3((rd() - 0.5) * 34, (rd() - 0.5) * 24 + 2.6, (rd() - 0.5) * 34), V3((rd() - 0.5) * 0.35, (rd() - 0.5) * 0.35, (rd() - 0.5) * 0.35), 1e9);
      polvo.col.fill(0.8); gas = puntos(300, 0.7, 1, [0.85, 0.92, 1]); S.props.add(polvo.pts, gas.pts);

      // ----- KD: casco, mochila, panel; objetos flotantes; cuerda -----
      traje = S.on('casco') ? trajeDeKD(rig) : null;
      flot = objetos(S);
      if (S.on('cuerda') && est && traje) {
        soga = {p: [], q: [], largo: 70, seg: []}; const sm = new THREE.MeshStandardMaterial({color: 0xe9e9ee, roughness: 0.6, metalness: 0.1, emissive: 0x222226});
        for (let i = 0; i < NS - 1; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5), sm); S.props.add(m); soga.seg.push(m); }
      } else soga = null;
      // textos
      label = KD.textPlane(S.parts('marca')); label2 = KD.textPlane(S.parts('sub'), 4.6, 80); S.props.add(label, label2);
      lucesBaliza = []; iniciar(S);
    },

    update(t, S) {
      if (t < ultT - 0.001) iniciar(S);
      const dt = clamp(t - ultT, 1 / 240, 1 / 20), t0 = ultT; ultT = t;
      const rig = S.rig, rt = rig.root, P = rig.base;

      // ===== KD: deriva (centro de masa), giro por propulsores y pivote en el centro del cuerpo =====
      com.v.addScaledVector(com.p, -0.07 * dt).multiplyScalar(1 - 0.03 * dt); com.p.addScaledVector(com.v, dt);      // fuerza suave hacia el centro + un poco de fricción de "sueño"
      spin.v.x += -0.9 * spin.a.x * dt; spin.v.y += -0.4 * spin.a.y * dt; spin.v.z += -0.9 * spin.a.z * dt;
      spin.v.multiplyScalar(1 - 0.35 * dt); spin.a.addScaledVector(spin.v, dt); E.sx = spin.a.x; E.sy = spin.a.y; E.sz = spin.a.z;
      const h = 2.4 * rt.scale.y; _v.set(0, -h, 0).applyEuler(rt.rotation);                                              // el cuerpo gira alrededor de su centro, no de los pies
      centro.set(P.x + com.p.x, P.y + rig.body.y + com.p.y + h, P.z + com.p.z);
      rt.position.copy(centro).add(_v); rt.updateMatrixWorld(true);

      // ===== propulsores (RCS): sueltan gas y empujan a KD en sentido contrario =====
      MANIOBRAS.forEach(m => { if (t0 < m.t && t >= m.t && traje) {
        const tb = traje.toberas[m.n], pw = traje.mochila.localToWorld(tb.p.clone()), dw = tb.d.clone().transformDirection(traje.mochila.matrixWorld);
        for (let i = 0; i < 70; i++) gas.spawn(pw, _w.copy(dw).multiplyScalar(5 + Math.random() * 6).add(V3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)).add(com.v), 0.5 + Math.random() * 0.9);
        com.v.addScaledVector(dw, -0.9);                                                                               // acción y reacción: KD se mueve al lado contrario
        _v.set(tb.p.x, tb.p.y - 0.15, tb.p.z - 0.78); const tq = _v.cross(tb.d);                                               // torque = posición × empuje: KD empieza a girar
        spin.v.x += -tq.x * 0.9; spin.v.y += -tq.y * 0.9; spin.v.z += -tq.z * 0.9;
        if (KD.audio && KD.audio.sfx) KD.audio.sfx('whoosh'); } });
      gas.step(dt);
      if (traje) traje.leds.forEach((m, i) => { m.color.setHex([0xff2a3a, 0x3aff7a, 0x3a9bff][i]).multiplyScalar(Math.sin(t * (3 + i * 1.7)) > 0.1 ? 1 : 0.15); });

      // ===== objetos flotando: movimiento libre, rebote entre ellos y contra KD =====
      const n = Math.ceil(dt * 120), hs = dt / n;
      for (let s = 0; s < n; s++) {
        flot.forEach(o => { o.p.addScaledVector(o.v, hs); _q.setFromAxisAngle(_v.copy(o.w).normalize(), o.w.length() * hs); o.m.quaternion.premultiply(_q);
          const d = o.p.distanceTo(centro); if (d > 8.5) o.v.addScaledVector(_v.copy(centro).sub(o.p).normalize(), (d - 8.5) * 0.9 * hs); });    // si se aleja mucho, una fuerza suave lo regresa
        for (let i = 0; i < flot.length; i++) {
          const a = flot[i]; _v.copy(a.p).sub(centro); let d = _v.length(), mn = a.r + 1.8;                              // KD es una esfera de radio ≈ 1.8
          if (d < mn) { _v.normalize(); const vn = a.v.dot(_v); if (vn < 0) { a.v.addScaledVector(_v, -1.8 * vn); com.v.addScaledVector(_v, 0.35 * vn * a.mass); a.w.addScaledVector(V3(_v.z, 0, -_v.x), 1.5); } a.p.copy(centro).addScaledVector(_v, mn); }
          for (let j = i + 1; j < flot.length; j++) { const b = flot[j]; _w.copy(b.p).sub(a.p); d = _w.length(); mn = a.r + b.r;
            if (d < mn && d > 1e-4) { _w.divideScalar(d); const rel = _v.copy(b.v).sub(a.v).dot(_w); if (rel < 0) { const k = -1.8 * rel / (1 / a.mass + 1 / b.mass); a.v.addScaledVector(_w, -k / a.mass); b.v.addScaledVector(_w, k / b.mass); }
              const sep = (mn - d) / 2; a.p.addScaledVector(_w, -sep); b.p.addScaledVector(_w, sep); } }
        }
      }
      flot.forEach(o => o.m.position.copy(o.p));

      // ===== cuerda de seguridad (Verlet): se ondula con KD y con la estación =====
      if (soga && est && traje) {
        est.g.updateMatrixWorld(true); const a = est.ancla.getWorldPosition(V3()), b = traje.anclaje.getWorldPosition(V3()); if (!soga.p.length) reiniciarSoga(a, b);
        const P0 = soga.p, Q0 = soga.q, L = soga.largo / (NS - 1), d2 = dt * dt;
        for (let i = 1; i < NS - 1; i++) { const p = P0[i], q = Q0[i]; _v.copy(p).sub(q).multiplyScalar(0.993); q.copy(p); p.add(_v);
          p.x += Math.sin(t * 0.8 + i * 0.7) * 0.9 * d2; p.y += Math.sin(t * 0.6 + i * 1.3) * 0.9 * d2; p.z += Math.cos(t * 0.7 + i * 0.9) * 0.9 * d2; }
        P0[0].copy(a); P0[NS - 1].copy(b);
        for (let k = 0; k < 14; k++) for (let i = 0; i < NS - 1; i++) { const p1 = P0[i], p2 = P0[i + 1]; _v.copy(p2).sub(p1); const d = _v.length() || 1e-6, df = (d - L) / d;
          const w1 = i === 0 ? 0 : 0.5, w2 = i + 1 === NS - 1 ? 0 : 0.5, tw = w1 + w2; if (!tw) continue; p1.addScaledVector(_v, df * w1 / tw); p2.addScaledVector(_v, -df * w2 / tw); }
        for (let i = 0; i < NS - 1; i++) { const m = soga.seg[i], p1 = P0[i], p2 = P0[i + 1]; _v.copy(p2).sub(p1); const d = _v.length() || 1e-6;
          m.position.copy(p1).addScaledVector(_v, 0.5); m.scale.set(1, d, 1); m.quaternion.setFromUnitVectors(_Y, _v.divideScalar(d)); }
      }

      // ===== el mundo gira despacio =====
      tierra.rotation.y = t * 0.03; nubes.rotation.y = t * 0.036; luna.rotation.y = t * 0.02; cielo.rotation.y = t * 0.004;
      estr1.material.size = 4.6 + Math.sin(t * 3.1) * 0.9; estr2.material.size = 4.6 + Math.sin(t * 2.3 + 2) * 0.9;
      if (est) { est.g.rotation.y = -0.6 + t * 0.02; est.alas.forEach((w, i) => { w.rotation.x = t * 0.12 + i * 0.15; }); est.dish.rotation.y = t * 0.5;
        est.balizas.forEach((b, i) => { const on = Math.sin(t * 4 + i * 1.3) > 0.3; b.m.visible = on; b.h.material.opacity = on ? 0.9 : 0.05; }); }
      if (asteroides) { rocas.forEach((o, i) => { _d.position.copy(o.p).addScaledVector(o.v, t); _d.scale.setScalar(o.s); _d.quaternion.setFromAxisAngle(o.ax, o.a0 + o.w * t); _d.updateMatrix(); asteroides.setMatrixAt(i, _d.matrix); });
        asteroides.instanceMatrix.needsUpdate = true; if (asteroides.instanceColor) asteroides.instanceColor.needsUpdate = true; }
      // polvo: da la vuelta al llegar al borde del cubo que rodea a KD
      { const pp = polvo.pos; for (let i = 0; i < polvo.max; i++) { const k = i * 3; pp[k] += polvo.vel[k] * dt; pp[k + 1] += polvo.vel[k + 1] * dt; pp[k + 2] += polvo.vel[k + 2] * dt;
          if (pp[k] > 17) pp[k] -= 34; else if (pp[k] < -17) pp[k] += 34; if (pp[k + 1] > 14.6) pp[k + 1] -= 24; else if (pp[k + 1] < -9.4) pp[k + 1] += 24; if (pp[k + 2] > 17) pp[k + 2] -= 34; else if (pp[k + 2] < -17) pp[k + 2] += 34; }
        polvo.geo.attributes.position.needsUpdate = true; polvo.geo.attributes.color.needsUpdate = true; }
      // cometas: cruzan el cielo cada cierto tiempo con su estela
      cometas.forEach((c, i) => { const ciclo = (t + i * 2.7) / 8, nn = Math.floor(ciclo), ph = (ciclo - nn) * 8 / 5;
        if (ph > 1) { c.head.visible = c.tail.visible = false; return; }
        const r = semillado(100 + nn * 7 + i * 13), sx = (r() - 0.5) * 500, sy = 40 + r() * 160, sz = -420 - r() * 100, dx = (r() < 0.5 ? -1 : 1) * (120 + r() * 80), dy = -(30 + r() * 40);
        c.head.visible = c.tail.visible = true; c.head.position.set(sx + dx * ph, sy + dy * ph, sz);
        const dir = _v.set(dx, dy, 0).normalize(); c.tail.position.copy(c.head.position).addScaledVector(dir, -45);
        const pH = c.head.position.clone().project(S.camera), pT = c.tail.position.clone().project(S.camera), asp = S.camera.aspect || 0.5625;
        c.tail.material.rotation = Math.atan2(pH.y - pT.y, (pH.x - pT.x) * asp); c.tail.scale.set(90, 3.2, 1); });
      // títulos flotantes que miran a la cámara
      label.position.set(centro.x, 7.6, -1); label2.position.set(centro.x, 6.7, -1); label.quaternion.copy(S.camera.quaternion); label2.quaternion.copy(S.camera.quaternion);
      label.position.y += Math.sin(t * 1.1) * 0.08; label2.position.y += Math.sin(t * 1.1 + 0.5) * 0.08;
      const aparece = k => Math.max(KD.easeOutBack(t - k), 0.001); label.scale.setScalar(aparece(0.5)); label2.scale.setScalar(aparece(1.1));
    },

    camera(t, cam, S) {
      const sel = S.opt('camara') || 'auto'; let nombre = sel;
      if (sel === 'auto') AUTO.forEach(([desde, toma]) => { if (t >= desde) nombre = toma; });
      cam.up.set(Math.sin(0.12 * Math.sin(t * 0.2)), Math.cos(0.12 * Math.sin(t * 0.2)), 0);             // inclinación lenta: en el espacio no hay "arriba"
      TOMAS[nombre](t, cam);
      S.rig.head.visible = nombre !== 'visor';
      cam.updateProjectionMatrix();
    }
  };

  function iniciar(S) {                // estado inicial de la simulación (también al reiniciar la grabación)
    com = {p: V3(), v: V3(0.05, 0.03, 0)}; spin = {a: V3(), v: V3()}; E.sx = E.sy = E.sz = 0;
    if (gas) gas.limpiar(); if (soga) soga.p = [];
    if (flot) { const r = semillado(77); flot.forEach(o => { let d; do { o.p.set((r() - 0.5) * 16, 2.6 + (r() - 0.5) * 10, (r() - 0.5) * 16); d = o.p.distanceTo(V3(0, 2.6, 0)); } while (d < 3.6 || d > 8.5);
      o.v.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9); o.w.set((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3); o.m.quaternion.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); }); }
  }
})();