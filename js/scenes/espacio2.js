// ESCENA: KD en el espacio, versión 2 — espacio muy oscuro, estrellas de fondo, un planeta vívido y una constelación KD.
// Sin meteoritos, asteroides ni cometas: solo KD flotando frente a un cielo limpio.
//
//  · Fondo: negro profundo, miles de estrellas de colores en 3 capas con parallax, estrellas brillantes con destello en cruz que titilan,
//    Vía Láctea muy tenue y dos manchas de gas casi invisibles para dar profundidad.
//  · Planeta vívido: gigante turquesa/magenta con bandas turbulentas y una tormenta en espiral, nubes que giran más rápido, halo de
//    atmósfera de dos colores que "respira", auroras en los polos, anillos con la división de Cassini, 3 lunas con órbita real y sus trayectorias.
//  · Constelaciones pequeñas: estrellas unidas por líneas de luz que se encienden poco a poco, con pulsos de luz que las recorren.
//  · KD con traje (casco, mochila, panel), gravedad cero, propulsores que lo empujan y lo hacen girar (igual que en "espacio").
//  · Alta resolución: planeta 2048×1024, cielo 4096×2048, anillos 1024², más de 7000 estrellas, galaxias espirales y lunas con cráteres.
//  · Casco muy visible: cristal reflectante, visor dorado, brillo de borde, aro con tornillos, antena, cámara y pantalla holográfica; parches KD en los hombros.
//  · 16 cámaras (6 panorámicas) con cortes automáticos. KD siempre queda centrado en el cuadro.
(function () {
  const ROJO = KD.config.TIE, TAU = Math.PI * 2;
  const E = KD.espacio = KD.espacio || {sx: 0, sy: 0, sz: 0};          // giros extra del gesto "flotar" (lo comparte con la escena "espacio")
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const _v = V3(), _w = V3(), _Y = V3(0, 1, 0);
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
  const texEspiga = () => una('espiga', () => {                  // estrella con destello en cruz
    const c = cv(256, 256), g = c.getContext('2d'), f = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.07, 'rgba(255,255,255,0.9)'); f.addColorStop(0.2, 'rgba(255,255,255,0.22)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'lighter';
    [[0, 1], [1, 0]].forEach(([a, b]) => { const l = g.createLinearGradient(128 - 128 * a, 128 - 128 * b, 128 + 128 * a, 128 + 128 * b); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.85)'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l; if (a) g.fillRect(0, 126, 256, 4); else g.fillRect(126, 0, 4, 256); });
    return tx(c); });
  const HALOS = {};
  const halo = (color, size, op = 0.9) => {
    const k = color + '|' + op; HALOS[k] = HALOS[k] || new THREE.SpriteMaterial({map: texBrillo(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    const s = new THREE.Sprite(HALOS[k]); s.scale.set(size, size, 1); return s;
  };

  // Ruido 3D (sin costuras en la esfera)
  const hash3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v), L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
  };
  const fbm = (x, y, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2; a *= 0.5; } return s; };

  // ---------- Texturas ----------
  function texGigante() {              // planeta gigante 2048×1024: bandas turbulentas turquesa → magenta → naranja y 3 tormentas en espiral
    const W = 2048, H = 1024, c = cv(W, H), g = c.getContext('2d'), img = g.createImageData(W, H);
    const pal = [[6, 30, 90], [16, 125, 195], [70, 220, 230], [238, 92, 192], [122, 30, 152], [255, 172, 92], [16, 125, 195]];
    const col = t => { t = (((t % 1) + 1) % 1) * (pal.length - 1); const i = Math.floor(t), f = t - i, a = pal[i], b = pal[Math.min(i + 1, pal.length - 1)]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
    const tormentas = [{lon: 1.3, lat: -0.28, r: 0.3}, {lon: 4.1, lat: 0.35, r: 0.13}, {lon: 5.5, lat: -0.55, r: 0.09}];
    for (let y = 0; y < H; y++) {
      const lat = (0.5 - y / H) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < W; x++) {
        const lon = x / W * TAU, X = cl * Math.cos(lon), Z = cl * Math.sin(lon), k = (y * W + x) * 4;
        const wx = fbm(X * 2.5 + 1, Y * 2.5, Z * 2.5, 3), wy = fbm(X * 2.5 + 5, Y * 2.5 + 3, Z * 2.5, 3);
        let rgb = col((Y * 7 + (wx - 0.5) * 2.8 + (wy - 0.5) * 1.0) / 3.4);
        const v = 0.8 + 0.4 * fbm(X * 14 + 2, Y * 14, Z * 14, 2); rgb = [rgb[0] * v, rgb[1] * v, rgb[2] * v];
        for (const st of tormentas) {
          let dl = lon - st.lon; dl -= TAU * Math.round(dl / TAU); const dx = dl * Math.cos(st.lat), dy = lat - st.lat, r = Math.hypot(dx * 0.8, dy * 1.7);
          if (r < st.r) { const f = 1 - r / st.r, sp = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 2 + r * (9 / st.r)), m = f * (0.35 + 0.5 * sp);
                          rgb = [rgb[0] + (255 - rgb[0]) * m, rgb[1] + (225 - rgb[1]) * m, rgb[2] + (250 - rgb[2]) * m]; }
        }
        img.data[k] = clamp(rgb[0], 0, 255); img.data[k + 1] = clamp(rgb[1], 0, 255); img.data[k + 2] = clamp(rgb[2], 0, 255); img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0); return tx(c);
  }
  function texVelo() {                 // nubes finas y brillantes 1024×512 que giran más rápido que el planeta
    const c = cv(1024, 512), g = c.getContext('2d'), img = g.createImageData(1024, 512);
    for (let y = 0; y < 512; y++) { const lat = (0.5 - y / 512) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < 1024; x++) { const lon = x / 1024 * TAU, k = (y * 1024 + x) * 4, n = fbm(cl * Math.cos(lon) * 2 + 3, Y * 9, cl * Math.sin(lon) * 2 + 1, 4);
        img.data[k] = 200; img.data[k + 1] = 255; img.data[k + 2] = 255; img.data[k + 3] = clamp((n - 0.56) * 4, 0, 1) * 190; } }
    g.putImageData(img, 0, 0); return tx(c);
  }
  function texAnillos(rin) {           // anillos con bandas finas, división de Cassini y tonos turquesa → rosa (rin = radio interior / exterior)
    const S = 1024, c = cv(S, S), g = c.getContext('2d'), img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const r = Math.hypot(x - S / 2, y - S / 2) / (S / 2), k = (y * S + x) * 4; if (r < rin || r > 1) continue;
      const u = (r - rin) / (1 - rin), d = 0.5 + 0.28 * Math.sin(u * 90 + vnoise(u * 30, 1.7, 0.3) * 8) + 0.22 * vnoise(u * 160, 3.1, 0.7);
      const gap = u > 0.58 && u < 0.64 ? 0.12 : 1, borde = Math.min(1, u * 14, (1 - u) * 14);
      img.data[k] = 150 + u * 105; img.data[k + 1] = 235 - u * 70; img.data[k + 2] = 255 - u * 35; img.data[k + 3] = clamp(d, 0, 1) * gap * borde * 235;
    }
    g.putImageData(img, 0, 0); return tx(c);
  }
  function texVia() {                  // Vía Láctea muy tenue 4096×2048 con decenas de miles de estrellas
    const W = 4096, H = 2048, r = semillado(41), c = cv(W, H), g = c.getContext('2d'); g.fillStyle = '#000004'; g.fillRect(0, 0, W, H);
    const banda = x => H / 2 + Math.sin(x / W * TAU) * H * 0.17, pal = ['70,45,120', '25,65,130', '120,35,85', '35,100,120'];
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 260; i++) { const x = r() * W, y = banda(x) + (r() - 0.5) * r() * H * 0.43, rd = 120 + r() * 400, col = pal[Math.floor(r() * pal.length)], f = g.createRadialGradient(x, y, 0, x, y, rd);
      f.addColorStop(0, `rgba(${col},0.05)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(x - rd, y - rd, rd * 2, rd * 2); }
    for (let i = 0; i < 32000; i++) { const x = r() * W, y = clamp(banda(x) + (r() - 0.5) * (r() < 0.72 ? H * 0.2 : H), 0, H - 1), b = Math.pow(r(), 3), sz = 0.7 + b * 2.2;
      g.fillStyle = `rgba(255,${240 + Math.floor(r() * 15)},${225 + Math.floor(r() * 30)},${0.1 + 0.8 * b})`; g.fillRect(x, y, sz, sz); }
    return tx(c);
  }
  function texNube(seed, col) {
    const r = semillado(seed), c = cv(256, 256), g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() * 80, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, rd = 25 + r() * 60, f = g.createRadialGradient(x, y, 0, x, y, rd);
      f.addColorStop(0, `rgba(${col},0.14)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(0, 0, 256, 256); }
    return tx(c);
  }

  function texEnv() {                  // "entorno" que se refleja en el cristal y los metales del traje: gas de colores, estrellas y una luz fuerte
    const c = cv(1024, 512), g = c.getContext('2d'), r = semillado(8); g.fillStyle = '#02030a'; g.fillRect(0, 0, 1024, 512);
    [[200, 260, 280, '40,220,230'], [620, 200, 320, '240,90,200'], [880, 330, 240, '120,60,200']].forEach(([x, y, rd, col]) => { const f = g.createRadialGradient(x, y, 0, x, y, rd); f.addColorStop(0, `rgba(${col},0.9)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(0, 0, 1024, 512); });
    const s = g.createRadialGradient(80, 120, 0, 80, 120, 100); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.3, 'rgba(255,240,220,0.8)'); s.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * 1024, r() * 512, 1.6, 1.6); }
    const t = tx(c); t.mapping = THREE.EquirectangularReflectionMapping; return t;
  }
  function texGalaxia() {              // galaxia espiral lejana
    const r = semillado(23), c = cv(512, 512), g = c.getContext('2d'); g.globalCompositeOperation = 'lighter';
    const f = g.createRadialGradient(256, 256, 0, 256, 256, 90); f.addColorStop(0, 'rgba(255,235,200,0.9)'); f.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = f; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const arm = i % 2, u = Math.pow(r(), 0.7), a = u * 6.5 + arm * Math.PI + (r() - 0.5) * 0.5, d = u * 230 + (r() - 0.5) * 14 * (1 + u * 2), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d * 0.9;
      g.fillStyle = `rgba(${150 + u * 100},${170 + u * 20},255,${0.1 + r() * 0.35})`; g.fillRect(x, y, 1.6, 1.6); }
    return tx(c);
  }
  function texCrater() {               // superficie con cráteres para las lunas
    const r = semillado(12), c = cv(1024, 512), g = c.getContext('2d'); g.fillStyle = '#9a9aa0'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 4000; i++) { const v = 110 + r() * 70; g.fillStyle = `rgba(${v},${v},${v + 4},0.35)`; g.fillRect(r() * 1024, r() * 512, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 160; i++) { const x = r() * 1024, y = r() * 512, rd = 4 + r() * r() * 46, f = g.createRadialGradient(x, y, rd * 0.2, x, y, rd);
      f.addColorStop(0, 'rgba(40,40,46,0.75)'); f.addColorStop(0.8, 'rgba(60,60,66,0.4)'); f.addColorStop(0.92, 'rgba(230,230,236,0.5)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.beginPath(); g.arc(x, y, rd, 0, TAU); g.fill(); }
    return tx(c);
  }
  function texHUD() {                  // pantalla holográfica dentro del casco
    const c = cv(512, 256), g = c.getContext('2d'); g.strokeStyle = 'rgba(120,255,230,0.95)'; g.fillStyle = 'rgba(120,255,230,0.95)'; g.lineWidth = 4;
    g.beginPath(); g.arc(70, 128, 52, 0, TAU); g.stroke(); g.beginPath(); g.arc(70, 128, 34, -1.2, 2.2); g.stroke();
    g.font = '700 34px monospace'; g.textBaseline = 'middle'; g.fillText('KD-01', 150, 50); g.font = '600 24px monospace'; g.fillText('O2  98%', 150, 98); g.fillText('V  3.2 km/s', 150, 134);
    for (let i = 0; i < 10; i++) g.fillRect(150 + i * 26, 176, 20, i < 8 ? 26 : 8);
    g.globalAlpha = 0.25; for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 512, 2);
    return tx(c);
  }

  function puntos(max, size, op, color) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), vel = new Float32Array(max * 3), vida = new Float32Array(max), vida0 = new Float32Array(max);
    for (let i = 0; i < max; i++) pos[i * 3 + 1] = -1e4;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({size, vertexColors: true, map: texBrillo(), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
    pts.frustumCulled = false; let n = 0;
    return {pts, pos, vel, vida, col, geo, max,
      spawn(p, v, life) { const i = n, k = i * 3; n = (n + 1) % max; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; vel[k] = v.x; vel[k + 1] = v.y; vel[k + 2] = v.z; vida[i] = vida0[i] = life; },
      step(dt) { for (let i = 0; i < max; i++) { if (vida[i] <= 0) continue; const k = i * 3; vida[i] -= dt;
        if (vida[i] <= 0) { pos[k + 1] = -1e4; col[k] = col[k + 1] = col[k + 2] = 0; continue; }
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        const f = vida[i] / vida0[i]; col[k] = color[0] * f; col[k + 1] = color[1] * f; col[k + 2] = color[2] * f; }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; },
      limpiar() { vida.fill(0); for (let i = 0; i < max; i++) { pos[i * 3 + 1] = -1e4; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; } }};
  }

  // ---------- Traje de KD ----------
  function trajeDeKD(rig) {
    const env = una('env', texEnv);                                    // los metales y el cristal reflejan el entorno (planeta, estrellas, luz)
    const M = (c, m, r, ei) => { const x = mat(c, m, r); x.envMap = env; x.envMapIntensity = ei; return x; };
    const gris = M(0xc9ced8, 0.85, 0.28, 0.9), blanco = M(0xf2f2f2, 0.3, 0.45, 0.6), oscuro = mat(0x20242d, 0.5, 0.5), cromo = M(0xe8ecf2, 1, 0.12, 1.4);
    const pa = (padre, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return rig.attach(padre, o); };    // crea una pieza y la registra (se quita sola al cambiar de escena)
    const H = rig.head;
    // ----- casco: cristal con reflejos, visor dorado, halo de borde, aro con tornillos, luces, antena, cámara y pantalla HUD -----
    pa(H, new THREE.SphereGeometry(1.38, 64, 48), new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.03, envMap: env, envMapIntensity: 1.5, transparent: true, opacity: 0.2, depthWrite: false}), 0, 0, 0);
    pa(H, new THREE.SphereGeometry(1.36, 48, 32, Math.PI / 2 - 1.0, 2.0, 0.55, 1.5), new THREE.MeshStandardMaterial({color: 0xffb84a, metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 1.7, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1}), 0, 0, 0);   // visor dorado
    pa(H, new THREE.SphereGeometry(1.43, 48, 32), new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0x6affee)}}, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,        // brillo de borde del cristal
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 c; void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0); gl_FragColor = vec4(c * f * 1.3, f * 0.9); }'}), 0, 0, 0);
    const aro = pa(H, new THREE.TorusGeometry(0.98, 0.13, 16, 64), cromo, 0, -1.12, 0); aro.rotation.x = Math.PI / 2;
    const franja = pa(H, new THREE.TorusGeometry(0.98, 0.035, 8, 64), glow(ROJO), 0, -1.12, 0.0); franja.rotation.x = Math.PI / 2; franja.position.y = -1.0;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pa(H, new THREE.SphereGeometry(0.05, 10, 8), oscuro, Math.cos(a) * 1.0, -1.12, Math.sin(a) * 1.0); }          // tornillos del aro
    [-1, 1].forEach(s => { const l = pa(H, new THREE.CylinderGeometry(0.1, 0.1, 0.14, 16), glow(0xffffff), s * 1.3, 0.1, 0.35); l.rotation.z = Math.PI / 2;
                           const h = halo(0xffffff, 1.4, 0.8); h.position.set(s * 1.38, 0.1, 0.35); rig.attach(H, h); });
    pa(H, B(0.6, 0.07, 0.14), glow(0xffffff), 0, 1.33, 0.45).rotation.x = -0.4;                                  // barra de luz superior
    const ant = pa(H, new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8), cromo, -1.2, 1.0, -0.3); ant.rotation.z = 0.25;
    const at = halo(0xff2a3a, 0.5, 1); at.position.set(-1.28, 1.4, -0.3); rig.attach(H, at); pa(H, new THREE.SphereGeometry(0.05, 8, 6), glow(0xff2a3a), -1.28, 1.4, -0.3);   // antena con punta roja
    pa(H, B(0.3, 0.2, 0.25), oscuro, 1.18, 0.9, 0.55); const lente = pa(H, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), glow(0x3a9bff), 1.18, 0.9, 0.7); lente.rotation.x = Math.PI / 2;   // cámara del casco
    const hud = new THREE.MeshBasicMaterial({map: una('hud', texHUD), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
    pa(H, new THREE.PlaneGeometry(0.9, 0.45), hud, 0.42, -0.3, 1.2).rotation.y = -0.25;                          // pantalla holográfica frente a la cara
    const ref = halo(0xffffff, 1.0, 0.5); ref.position.set(0.55, 0.75, 1.22); rig.attach(H, ref);                // brillo del cristal
    // ----- cuello, mochila y panel -----
    pa(rig.root, new THREE.CylinderGeometry(0.5, 0.58, 0.28, 32), cromo, 0, 2.98, 0);
    pa(rig.root, new THREE.TorusGeometry(0.55, 0.05, 8, 32), glow(ROJO), 0, 2.86, 0).rotation.x = Math.PI / 2;
    const mochila = new THREE.Group(); mochila.position.set(0, 2.25, -0.78); rig.attach(rig.root, mochila);
    pa(mochila, B(1.25, 1.6, 0.55), gris, 0, 0, 0); pa(mochila, B(1.3, 0.12, 0.6), oscuro, 0, 0.5, 0); pa(mochila, B(0.9, 0.5, 0.1), oscuro, 0, -0.15, -0.3);
    [-1, 1].forEach(s => { pa(mochila, new THREE.CylinderGeometry(0.2, 0.2, 1.35, 28), blanco, s * 0.36, 0.05, -0.42); pa(mochila, new THREE.TorusGeometry(0.2, 0.03, 8, 28), glow(ROJO), s * 0.36, 0.5, -0.42).rotation.x = Math.PI / 2;
                           pa(mochila, new THREE.SphereGeometry(0.2, 20, 12, 0, TAU, 0, Math.PI / 2), blanco, s * 0.36, 0.72, -0.42); });
    pa(mochila, B(1.1, 0.06, 0.04), glow(ROJO), 0, 0.82, 0.29);
    const leds = [[0xff2a3a, -0.4], [0x3aff7a, -0.2], [0x3a9bff, 0]].map(([c, x]) => { const m = glow(c); pa(mochila, new THREE.SphereGeometry(0.05, 8, 6), m, x, -0.1, -0.33); return m; });
    const toberas = [[-0.62, 0.78], [0.62, 0.78], [-0.62, -0.72], [0.62, -0.72]].map(([x, y]) => { const sx = Math.sign(x), sy = Math.sign(y), d = _v.set(sx * 0.7, sy * 0.5, -0.5).normalize().clone();
      const t = pa(mochila, new THREE.ConeGeometry(0.1, 0.22, 12, 1, true), oscuro, x + sx * 0.08, y + sy * 0.06, -0.12); t.quaternion.setFromUnitVectors(_Y, d); t.material.side = THREE.DoubleSide;
      return {p: V3(x + sx * 0.14, y + sy * 0.1, -0.12), d}; });
    const panel = new THREE.Group(); panel.position.set(-0.45, 1.55, 0.44); rig.attach(rig.root, panel);
    pa(panel, B(0.5, 0.34, 0.06), oscuro, 0, 0, 0); pa(panel, B(0.3, 0.14, 0.02), glow(0x3aff7a, 0.8), -0.06, 0.05, 0.04);
    [[0xff2a3a, 0.14], [0xffc83a, 0.2]].forEach(([c, x]) => pa(panel, new THREE.SphereGeometry(0.03, 8, 6), glow(c), x, -0.07, 0.04));
    // ----- parches KD en los hombros y puños con anillo luminoso -----
    [[rig.armR, 1], [rig.armL, -1]].forEach(([a, s]) => {
      const p = new THREE.Group(); p.position.set(s * 0.225, -0.32, 0); p.rotation.y = s * Math.PI / 2; rig.attach(a.sh, p);
      const d = new THREE.CylinderGeometry(0.17, 0.17, 0.03, 32); d.rotateX(Math.PI / 2); pa(p, d, mat(0x050507, 0.6, 0.2), 0, 0, 0); pa(p, new THREE.TorusGeometry(0.16, 0.02, 8, 32), glow(ROJO), 0, 0, 0.02);
      const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, 0.045, 0.02); p.add(kd);
      pa(a.el, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 24), blanco, 0, -0.6, 0); pa(a.el, new THREE.TorusGeometry(0.225, 0.025, 8, 28), glow(ROJO), 0, -0.66, 0).rotation.x = Math.PI / 2;
    });
    return {leds, toberas, mochila, hud};
  }

  // ---------- Constelaciones ----------
  function constelacion(pts, pares, k, color, grosor, tam, big) {      // estrellas con destello unidas por líneas de luz, con pulsos que viajan por ellas
    const g = new THREE.Group(), mS = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}), rutas = [];
    pares.forEach(([a, b]) => { const A = V3(pts[a][0] * k, pts[a][1] * k, 0), Bv = V3(pts[b][0] * k, pts[b][1] * k, 0), d = Bv.clone().sub(A), l = d.length(); rutas.push([A, Bv]);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(grosor, grosor, 1, 6), mS); m.position.copy(A).addScaledVector(d, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(_Y, d.divideScalar(l)); g.add(m); });
    const estr = pts.map((p, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: texEspiga(), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
      s.userData.b = tam * (big && big.includes(i) ? 1.6 : 1); s.scale.set(tam, tam, 1); s.position.set(p[0] * k, p[1] * k, 0); g.add(s); return s; });
    const mP = new THREE.SpriteMaterial({map: texBrillo(), color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    const pulsos = rutas.map(() => { const s = new THREE.Sprite(mP); s.scale.set(0.001, 0.001, 1); g.add(s); return s; });
    return {g, mS, estr, tam, rutas, pulsos};
  }
  // ---------- Cámaras ----------
  // KD está cerca de (0, 2.6, 0) y mira hacia +z. El planeta y la constelación están detrás de él (z negativa).
  let centro = V3(0, 2.6, 0);
  const PLANETA = V3(48, -40, -250), RP = 55;
  const TOMAS = {
    // --- planos cercanos (KD siempre en el centro del cuadro) ---
    frontal:     (t, c) => { c.fov = 40; c.position.set(centro.x + Math.sin(t * 0.3) * 1.0, centro.y + 0.6, 12.5); c.lookAt(centro.x, centro.y + 1.0, 0); },
    orbita:      (t, c) => { const a = Math.sin(t * 0.25) * 1.15; c.fov = 42; c.position.set(centro.x + Math.sin(a) * 12, centro.y + 1.5 + Math.sin(t * 0.5), Math.cos(a) * 12); c.lookAt(centro.x, centro.y + 0.8, 0); },
    cascoLado:   (t, c) => { c.fov = 26; c.position.set(centro.x + 3.0 + Math.sin(t * 0.4) * 0.3, centro.y + 1.7, 2.6); c.lookAt(centro.x, centro.y + 1.55, centro.z + 0.2); },       // 3/4 del casco: se ve el reflejo del visor
    casco:       (t, c) => { c.fov = 30; c.position.set(centro.x + 1.4 + Math.sin(t * 0.5) * 0.4, centro.y + 1.4, 3.8); c.lookAt(centro.x, centro.y + 1.35, centro.z + 0.1); },
    espalda:     (t, c) => { c.fov = 44; c.position.set(centro.x + 1.8 + Math.sin(t * 0.4) * 0.6, centro.y + 1.0, -6.5); c.lookAt(centro.x, centro.y + 0.4, centro.z - 0.8); },          // de espaldas: mochila y propulsores
    vertigo:     (t, c) => { const d = 7 + 7 * (0.5 + 0.5 * Math.sin(t * 0.5)); c.fov = 2 * Math.atan(3.6 / d) * 180 / Math.PI; c.position.set(centro.x, centro.y + 0.5, d); c.lookAt(centro); },   // zoom vértigo
    heroe:       (t, c) => { c.fov = 48; c.position.set(centro.x + 2.0, centro.y - 3.2, 8); c.lookAt(centro.x, centro.y + 1.3, 0); },
    visor:       (t, c) => { c.fov = 80; c.position.set(centro.x, centro.y + 1.4, centro.z + 0.5); c.lookAt(centro.x + Math.sin(t * 0.3) * 2, centro.y + 0.9 + Math.sin(t * 0.4) * 0.4, centro.z + 12); },
    ojoDePez:    (t, c) => { c.fov = 105; c.position.set(centro.x, centro.y + 0.6, 5.2); c.lookAt(centro.x, centro.y + 1.2, 0); },
    cenital:     (t, c) => { c.fov = 48; c.position.set(centro.x + Math.sin(t * 0.2) * 3, centro.y + 14, 4); c.up.set(0, 0, -1); c.lookAt(centro); },
    // --- vistas panorámicas ---
    granAngular: (t, c) => { c.fov = 62; c.position.set(centro.x + Math.sin(t * 0.2) * 3, centro.y + 2.5, 26); c.lookAt(centro.x, centro.y + 5.5, 0); },                              // KD pequeño al centro, el planeta y las estrellas detrás
    planeta:     (t, c) => { c.fov = 56; c.position.set(centro.x - 6, 3, 8); c.lookAt(PLANETA.x * 0.7, PLANETA.y * 0.45, PLANETA.z); },                                            // KD en primer plano y el planeta al fondo
    panPlaneta:  (t, c) => { const u = 0.5 + 0.5 * Math.sin(t * 0.35); c.fov = 68; c.position.set(centro.x, centro.y + 0.5, 16); c.lookAt(-60 + u * 140, -10 - u * 25, -200); },        // barrido horizontal del cielo hasta el planeta
    vueloPlaneta:(t, c) => { c.fov = 62; c.position.set(-35 + Math.sin(t * 0.3) * 12, 22 + Math.sin(t * 0.2) * 6, -105 + Math.cos(t * 0.25) * 10); c.lookAt(PLANETA.x, PLANETA.y + 8, PLANETA.z); },   // sobrevuelo: anillos y lunas completos
    panCielo:    (t, c) => { c.fov = 72; c.position.set(centro.x, 1.2, 12); c.lookAt(Math.sin(t * 0.3) * 60, 45 + 25 * Math.sin(t * 0.2), -150); },                                 // mirando hacia arriba: estrellas y constelaciones, KD abajo
    dron:        (t, c) => { const a = Math.sin(t * 0.22) * 1.3, r = 42; c.fov = 42; c.position.set(centro.x + Math.sin(a) * r, centro.y + 10 + Math.sin(t * 0.4) * 3, Math.cos(a) * r * 0.8 + 8); c.lookAt(centro.x, centro.y + 4, 0); }   // órbita lejana
  };
  const AUTO = [[0, 'granAngular'], [2.5, 'frontal'], [5, 'casco'], [7, 'cascoLado'], [9, 'espalda'], [11, 'panPlaneta'], [14.5, 'vueloPlaneta'], [17.5, 'panCielo'], [20, 'dron'], [22.5, 'frontal']];
  const OPCIONES = [['auto', 'Automática (cortes)'], ['frontal', 'De frente'], ['orbita', 'Vaivén alrededor'], ['casco', 'Primer plano del casco'], ['cascoLado', 'Casco de 3/4 (visor)'], ['espalda', 'De espaldas (mochila)'],
                    ['granAngular', 'Panorámica: gran angular'], ['planeta', 'Panorámica: KD y el planeta'], ['panPlaneta', 'Panorámica: barrido al planeta'], ['vueloPlaneta', 'Panorámica: sobrevuelo del planeta'],
                    ['panCielo', 'Panorámica: el cielo estrellado'], ['dron', 'Panorámica: dron lejano'], ['ojoDePez', 'Ojo de pez'], ['vertigo', 'Zoom vértigo'], ['heroe', 'Héroe (contrapicado)'], ['visor', 'Desde el visor'], ['cenital', 'Desde arriba']];

  const MANIOBRAS = [{t: 3.2, n: 0}, {t: 8.0, n: 3}, {t: 12.6, n: 1}, {t: 17.2, n: 2}, {t: 21.5, n: 0}];    // disparos de propulsores
  let chispasAnillo, galax, mundo, cielo, planeta, velo, anillos, lunas, auroras, atm, rim, estrB, constel, polvo, gas, traje, label, label2, ultT, com, spin, tPlaneta;

  KD.scenes.espacio2 = {
    title: 'KD en el espacio 2 (oscuro)',
    duration: 24,
    background: 0x000003,
    fog: [1500, 3000],
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'marca', label: 'Título', value: 'KROM DIGITAL'}, {id: 'sub', label: 'Subtítulo', value: 'Más allá del límite', tone: 'plano'}],
    toggles: [{id: 'planeta', label: 'Planeta', value: true}, {id: 'anillos', label: 'Anillos y lunas', value: true}, {id: 'constelacion', label: 'Constelaciones', value: true}, {id: 'casco', label: 'Casco y mochila', value: true}],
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
      // luz: poca y con color. Luz principal desde la izquierda-frente, reflejo turquesa desde abajo y magenta desde la derecha
      const Lz = S.lights; Lz.amb.color.set(0x4a5a9a); Lz.amb.intensity = 0.18; Lz.key.color.set(0xfff0e0); Lz.key.intensity = 1.9; Lz.key.position.set(-7, 3.5, 4);
      Lz.back.intensity = 1.0; Lz.rim.intensity = 1.2;
      const sh = Lz.key.shadow.camera; Object.assign(sh, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60}); sh.updateProjectionMatrix();
      S.props.add(new THREE.HemisphereLight(0x05060c, 0x2fe0e0, 0.6));
      const fill = new THREE.DirectionalLight(0xff5ac8, 0.5); fill.position.set(6, 0, 5); S.props.add(fill);

      mundo = new THREE.Group(); S.props.add(mundo);
      // ----- fondo oscuro con estrellas (3 capas que giran a distinta velocidad = parallax) -----
      cielo = [0, 1, 2].map(() => { const g = new THREE.Group(); mundo.add(g); return g; });
      put(cielo[0], new THREE.SphereGeometry(2000, 48, 24), new THREE.MeshBasicMaterial({map: una('via', texVia), color: 0x909090, side: THREE.BackSide, fog: false}), 0, 0, 0);
      const r = semillado(9), temp = [0.6, 0.08, 0.12, 0.58, 0.95];
      const capa = (g, n, size, op, brillo, radio) => { const pos = [], col = [], c = new THREE.Color();
        for (let i = 0; i < n; i++) { const a = r() * TAU, z = r() * 2 - 1, q = Math.sqrt(1 - z * z); pos.push(Math.cos(a) * q * radio, z * radio, Math.sin(a) * q * radio);
          c.setHSL(temp[Math.floor(r() * temp.length)], 0.55 + r() * 0.4, 0.72 + r() * 0.22); col.push(c.r, c.g, c.b); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const m = new THREE.Points(geo, new THREE.PointsMaterial(Object.assign({size, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, opacity: op}, brillo ? {map: texBrillo(), blending: THREE.AdditiveBlending, depthWrite: false} : {})));
        g.add(m); return m; };
      capa(cielo[0], 6500, 1.4, 0.85, false, 1500); estrB = [capa(cielo[1], 900, 3.2, 0.9, true, 1400), capa(cielo[2], 220, 5.5, 1, true, 1300)];
      galax = [[-120, -25, -800, 120, 0xffffff, 0.8], [150, 170, -900, 60, 0xffd6a0, 0.7]].map(([x, y, z, sz, c, op]) => {          // galaxias espirales lejanas
        const m = new THREE.SpriteMaterial({map: una('galaxia', texGalaxia), color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}); const sp = new THREE.Sprite(m); sp.scale.set(sz, sz, 1); sp.position.set(x, y, z); cielo[0].add(sp); return m; });
      [['255,90,160', 0.12], ['70,170,255', 0.1], ['150,90,255', 0.08]].forEach(([c, op], i) => {                // gas casi invisible: solo para dar profundidad
        const s = new THREE.Sprite(new THREE.SpriteMaterial({map: una('neb' + i, () => texNube(60 + i, c)), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
        s.scale.set(800, 800, 1); s.position.set([-500, 650, 100][i], [-250, 150, 380][i], [-950, -700, -1000][i]); cielo[0].add(s); });
      // estrellas brillantes con destello en cruz, que titilan por grupos
      const cols = [0xffffff, 0xaed4ff, 0xffd6a0, 0xffb0e0]; estrB.mats = cols.map(c => new THREE.SpriteMaterial({map: texEspiga(), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
      for (let i = 0; i < 140; i++) { const s = new THREE.Sprite(estrB.mats[i % 4]), a = r() * TAU, z = r() * 1.6 - 0.8, q = Math.sqrt(1 - z * z), d = 1250 + r() * 100; s.scale.setScalar(14 + r() * r() * 46); s.position.set(Math.cos(a) * q * d, z * d, Math.sin(a) * q * d); cielo[1].add(s); }
      const luz = halo(0xbcd8ff, 260, 0.55); luz.position.set(-700, 380, -520); mundo.add(luz);                      // una estrella azul muy brillante en una esquina

      // ----- planeta vívido -----
      planeta = null; anillos = null; lunas = [];
      if (S.on('planeta')) {
        tPlaneta = new THREE.Group(); tPlaneta.position.copy(PLANETA); mundo.add(tPlaneta);
        const tex = una('gigante', texGigante);
        planeta = new THREE.Mesh(new THREE.SphereGeometry(RP, 128, 96), new THREE.MeshStandardMaterial({map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.75, metalness: 0})); tPlaneta.add(planeta);
        velo = new THREE.Mesh(new THREE.SphereGeometry(RP * 1.012, 96, 64), new THREE.MeshStandardMaterial({map: una('velo', texVelo), transparent: true, depthWrite: false, roughness: 1, emissive: 0x88ffff, emissiveIntensity: 0.15})); tPlaneta.add(velo);
        rim = new THREE.Mesh(new THREE.SphereGeometry(RP * 1.03, 64, 48), new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0xff5ad2)}, k: {value: 1.6}}, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
          vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 c; uniform float k; void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.2); gl_FragColor = vec4(c * f * k, f); }'})); tPlaneta.add(rim);
        atm = new THREE.Mesh(new THREE.SphereGeometry(RP * 1.22, 64, 48), new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0x2fd8ff)}, k: {value: 1.0}}, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
          vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'varying vec3 vN; uniform vec3 c; uniform float k; void main(){ float i = pow(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 3.0); gl_FragColor = vec4(c, 1.0) * clamp(i * k, 0.0, 1.0); }'})); tPlaneta.add(atm);
        const gl = halo(0x58c8ff, RP * 6, 0.22); tPlaneta.add(gl);                                                                    // resplandor general
        auroras = [1, -1].map(s => { const m = new THREE.MeshBasicMaterial({color: s > 0 ? 0x6affc8 : 0xff6ad2, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false});
          const a = put(tPlaneta, new THREE.TorusGeometry(RP * 0.47, RP * 0.025, 8, 96), m, 0, s * RP * 0.88, 0); a.rotation.x = Math.PI / 2; return m; });
        if (S.on('anillos')) {
          const rin = 1.4 / 2.3, mr = new THREE.MeshBasicMaterial({map: una('anillos', () => texAnillos(rin)), transparent: true, side: THREE.DoubleSide, depthWrite: false});
          anillos = new THREE.Group(); anillos.rotation.set(1.2, 0, 0.35); tPlaneta.add(anillos); put(anillos, new THREE.RingGeometry(RP * 2.3 * rin, RP * 2.3, 160, 1), mr, 0, 0, 0).rotation.x = -Math.PI / 2;
          lunas = [{d: 2.9, r: 3.6, c: 0xbfe9ff, th: 0.5}, {d: 3.6, r: 2.8, c: 0xff9a6a, th: 2.4}, {d: 4.4, r: 4.6, c: 0xc58bff, th: 4.4}].map(o => {                // órbitas reales: más lejos = más lento (ω ∝ d^-1.5)
            const cr = una('crater', texCrater), m = put(anillos, new THREE.SphereGeometry(o.r, 48, 36), new THREE.MeshStandardMaterial({color: o.c, map: cr, bumpMap: cr, bumpScale: 2, emissive: o.c, emissiveIntensity: 0.22, roughness: 0.8}), 0, 0, 0);
            const hl = halo(o.c, o.r * 5, 0.35); m.add(hl);
            const tr = put(anillos, new THREE.TorusGeometry(RP * o.d, 0.25, 6, 160), new THREE.MeshBasicMaterial({color: o.c, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false}), 0, 0, 0); tr.rotation.x = Math.PI / 2;
            return Object.assign(o, {m, w: 0.5 * Math.pow(o.d / 2.9, -1.5)}); });
          const sp = [], rs = semillado(66); for (let i = 0; i < 900; i++) { const a = rs() * TAU, d = RP * (1.4 + rs() * 0.9); sp.push(Math.cos(a) * d, (rs() - 0.5) * 0.8, Math.sin(a) * d); }   // destellos de hielo en los anillos
          const gsp = new THREE.BufferGeometry(); gsp.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
          const pts = new THREE.Points(gsp, new THREE.PointsMaterial({color: 0xdff6ff, size: 1.8, sizeAttenuation: false, map: texBrillo(), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false})); anillos.add(pts); chispasAnillo = pts;
        }
      }
      // ----- constelaciones -----
      constel = [];
      if (S.on('constelacion')) {                                                                                  // constelaciones pequeñas repartidas por el cielo
        const rc = semillado(31);
        [[-62, 105, -420], [58, 74, -400], [-70, -40, -430], [-330, 150, -430], [300, 210, -540], [-420, -30, -300], [260, -150, -460], [10, 260, -560]].forEach((p, i) => {
          const n = 5 + Math.floor(rc() * 3), pts = [[0, 0]]; for (let j = 1; j < n; j++) { const q = pts[j - 1]; pts.push([q[0] + 1 + rc() * 2, q[1] + (rc() - 0.5) * 3]); }
          const cx = pts.reduce((a, q) => a + q[0], 0) / n, cy = pts.reduce((a, q) => a + q[1], 0) / n, cen = pts.map(q => [q[0] - cx, q[1] - cy]);       // centradas para ubicarlas bien
          const c = constelacion(cen, cen.slice(1).map((_, j) => [j, j + 1]), 5, 0xaed4ff, 0.14, 12); c.g.position.set(p[0], p[1], p[2]); c.g.lookAt(0, 3, 0); c.t0 = 1 + i * 0.6; mundo.add(c.g); constel.push(c); });
      }
      // ----- polvo espacial muy fino y gas de los propulsores -----
      polvo = puntos(140, 0.12, 0.5, [0.8, 0.88, 1]); const rd = semillado(21);
      for (let i = 0; i < 140; i++) polvo.spawn(V3((rd() - 0.5) * 34, (rd() - 0.5) * 24 + 2.6, (rd() - 0.5) * 34), V3((rd() - 0.5) * 0.3, (rd() - 0.5) * 0.3, (rd() - 0.5) * 0.3), 1e9);
      polvo.col.fill(0.8); gas = puntos(300, 0.7, 1, [0.85, 0.92, 1]); S.props.add(polvo.pts, gas.pts);
      traje = S.on('casco') ? trajeDeKD(rig) : null;
      label = KD.textPlane(S.parts('marca')); label2 = KD.textPlane(S.parts('sub'), 4.6, 80); S.props.add(label, label2);
      iniciar();
    },

    update(t, S) {
      if (t < ultT - 0.001) iniciar();
      const dt = clamp(t - ultT, 1 / 240, 1 / 20), t0 = ultT; ultT = t;
      const rig = S.rig, rt = rig.root, P = rig.base;

      // ===== KD: deriva, giro por propulsores y pivote en el centro del cuerpo =====
      com.v.addScaledVector(com.p, -0.07 * dt).multiplyScalar(1 - 0.03 * dt); com.p.addScaledVector(com.v, dt);
      spin.v.x += -0.9 * spin.a.x * dt; spin.v.y += -0.4 * spin.a.y * dt; spin.v.z += -0.9 * spin.a.z * dt;
      spin.v.multiplyScalar(1 - 0.35 * dt); spin.a.addScaledVector(spin.v, dt); E.sx = spin.a.x; E.sy = spin.a.y; E.sz = spin.a.z;
      const h = 2.4 * rt.scale.y; _v.set(0, -h, 0).applyEuler(rt.rotation);
      centro.set(P.x + com.p.x, P.y + rig.body.y + com.p.y + h, P.z + com.p.z); rt.position.copy(centro).add(_v); rt.updateMatrixWorld(true);
      // ===== propulsores: sueltan gas y empujan a KD al lado contrario (acción y reacción) =====
      MANIOBRAS.forEach(m => { if (t0 < m.t && t >= m.t && traje) {
        const tb = traje.toberas[m.n], pw = traje.mochila.localToWorld(tb.p.clone()), dw = tb.d.clone().transformDirection(traje.mochila.matrixWorld);
        for (let i = 0; i < 70; i++) gas.spawn(pw, _w.copy(dw).multiplyScalar(5 + Math.random() * 6).add(V3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)).add(com.v), 0.5 + Math.random() * 0.9);
        com.v.addScaledVector(dw, -0.9);
        _v.set(tb.p.x, tb.p.y - 0.15, tb.p.z - 0.78); const tq = _v.cross(tb.d); spin.v.x += -tq.x * 0.9; spin.v.y += -tq.y * 0.9; spin.v.z += -tq.z * 0.9;
        if (KD.audio && KD.audio.sfx) KD.audio.sfx('whoosh'); } });
      gas.step(dt);
      if (traje) traje.leds.forEach((m, i) => { m.color.setHex([0xff2a3a, 0x3aff7a, 0x3a9bff][i]).multiplyScalar(Math.sin(t * (3 + i * 1.7)) > 0.1 ? 1 : 0.15); });

      // ===== el cielo vive: parallax, titileo, planeta que gira, auroras que respiran y lunas en órbita =====
      cielo[0].rotation.y = t * 0.002; cielo[1].rotation.y = t * 0.004; cielo[2].rotation.y = t * 0.006;
      estrB.mats.forEach((m, i) => { m.opacity = 0.65 + 0.35 * Math.sin(t * (2 + i * 0.7) + i * 2); });
      estrB[0].material.size = 3.2 + Math.sin(t * 2.7) * 0.5; estrB[1].material.size = 5.5 + Math.sin(t * 2.1 + 1) * 0.9;
      if (planeta) { planeta.rotation.y = t * 0.05; velo.rotation.y = t * 0.075; rim.material.uniforms.k.value = 1.5 + 0.35 * Math.sin(t * 1.2); atm.material.uniforms.k.value = 1 + 0.2 * Math.sin(t * 0.9 + 1);
        auroras.forEach((m, i) => { m.opacity = 0.4 + 0.25 * Math.sin(t * 1.6 + i * 2); });
        lunas.forEach(o => { const a = o.th + o.w * t; o.m.position.set(Math.cos(a) * RP * o.d, 0, Math.sin(a) * RP * o.d); }); }
      constel.forEach((c, i) => { const f = clamp((t - c.t0) / 2, 0, 1); c.mS.opacity = f * (0.6 + 0.15 * Math.sin(t * 2 + i));
        c.estr.forEach((s, j) => { s.material.opacity = f; s.scale.setScalar((s.userData.b || c.tam) * (1 + 0.2 * Math.sin(t * 3 + j * 1.7))); });
        c.pulsos.forEach((s, j) => { const u = (t * 0.45 + j * 0.37) % 1; s.position.copy(c.rutas[j][0]).lerp(c.rutas[j][1], u); s.scale.setScalar(f * c.tam * 0.55 * Math.sin(u * Math.PI) + 0.001); });        // pulsos de luz que recorren las líneas
        if (c.aro) c.aro.opacity = f * (0.5 + 0.2 * Math.sin(t * 1.5)); if (c.polvo) c.polvo.opacity = f * (0.45 + 0.3 * Math.sin(t * 4)); });
      if (chispasAnillo) chispasAnillo.material.opacity = 0.5 + 0.3 * Math.sin(t * 3); galax.forEach((m, i) => { m.rotation = t * 0.01 * (i ? -1 : 1); });
      if (traje) traje.hud.opacity = 0.62 + 0.12 * Math.sin(t * 7) + (Math.sin(t * 23) > 0.96 ? -0.3 : 0);                    // la pantalla del casco parpadea
      { const pp = polvo.pos; for (let i = 0; i < polvo.max; i++) { const k = i * 3; pp[k] += polvo.vel[k] * dt; pp[k + 1] += polvo.vel[k + 1] * dt; pp[k + 2] += polvo.vel[k + 2] * dt;
          if (pp[k] > 17) pp[k] -= 34; else if (pp[k] < -17) pp[k] += 34; if (pp[k + 1] > 14.6) pp[k + 1] -= 24; else if (pp[k + 1] < -9.4) pp[k + 1] += 24; if (pp[k + 2] > 17) pp[k + 2] -= 34; else if (pp[k + 2] < -17) pp[k + 2] += 34; }
        polvo.geo.attributes.position.needsUpdate = true; polvo.geo.attributes.color.needsUpdate = true; }
      // títulos flotantes que miran a la cámara
      label.position.set(centro.x, 7.6 + Math.sin(t * 1.1) * 0.08, -1); label2.position.set(centro.x, 6.7 + Math.sin(t * 1.1 + 0.5) * 0.08, -1);
      label.quaternion.copy(S.camera.quaternion); label2.quaternion.copy(S.camera.quaternion);
      const aparece = k => Math.max(KD.easeOutBack(t - k), 0.001); label.scale.setScalar(aparece(0.5)); label2.scale.setScalar(aparece(1.1));
    },

    camera(t, cam, S) {
      const sel = S.opt('camara') || 'auto'; let nombre = sel;
      if (sel === 'auto') AUTO.forEach(([desde, toma]) => { if (t >= desde) nombre = toma; });
      cam.up.set(Math.sin(0.1 * Math.sin(t * 0.2)), Math.cos(0.1 * Math.sin(t * 0.2)), 0);               // inclinación lenta: en el espacio no hay "arriba"
      TOMAS[nombre](t, cam);
      S.rig.head.visible = nombre !== 'visor';
      cam.updateProjectionMatrix();
    }
  };

  function iniciar() {                 // estado inicial de la simulación (también al reiniciar la grabación)
    com = {p: V3(), v: V3(0.05, 0.03, 0)}; spin = {a: V3(), v: V3()}; E.sx = E.sy = E.sz = 0; if (gas) gas.limpiar();
  }
})();