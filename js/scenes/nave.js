// ESCENA: KD dentro de la nave espacial (puente de mando "KD-1"). Hace juego con las escenas "espacio" y "espacio2".
//
//  · Puente de mando: gran ventana panorámica con tres vidrios y parante rojo, tablero con pantallas animadas (radar, sistemas,
//    globo, gráfica), consolas laterales, dos sillones de piloto, holograma giratorio del logo KD, piso con el logo de la marca,
//    tiras de luz roja, techo con costillas y luces, escotilla al fondo.
//  · Por la ventana: la Tierra (continentes, nubes y atmósfera que brilla en el borde), el Sol con destello, Vía Láctea,
//    estrellas que titilan y una estación espacial que pasa flotando. El Sol entra por la ventana y proyecta los parantes en el piso.
//  · Gravedad cero (casilla): KD flota con el gesto "flotar" y por la cabina vuelan objetos que rebotan en las paredes.
//  · Alerta roja (casilla): luces giratorias, pantallas en rojo y pitidos.
//  · 10 cámaras, con cortes automáticos.
(function () {
  const ROJO = KD.config.TIE, TAU = Math.PI * 2;
  KD.espacio = KD.espacio || {sx: 0, sy: 0, sz: 0};          // el gesto "flotar" suma de aquí giros extra al cuerpo (aquí se quedan en 0)
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Utilidades ----------
  const mat = (c, m = 0.2, r = 0.7) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r});
  const glow = (c, op) => new THREE.MeshBasicMaterial(op ? {color: c, transparent: true, opacity: op} : {color: c});
  const aditivo = (c, op) => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false});
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (padre, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = !!m.isMeshStandardMaterial; padre.add(o); return o; };
  const proyecta = o => { o.castShadow = true; return o; };                        // solo lo que debe hacer sombra (marcos, parantes, sillones...)
  const semillado = s => { let a = s; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  let ANI = 1;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tx = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; return t; };
  const repetir = (t, x, y) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const CACHE = {}; const una = (k, fn) => CACHE[k] || (CACHE[k] = fn());          // las texturas pesadas se dibujan una sola vez

  const texBrillo = () => una('brillo', () => { const c = cv(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tx(c); });
  const halo = (color, size, op = 0.9) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: texBrillo(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); s.scale.set(size, size, 1); return s; };

  // Ruido 3D (para los continentes y las nubes sin costuras en la esfera)
  const hash3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const L = (a, b, t) => a + (b - a) * t, c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
  };
  const fbm = (x, y, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2; a *= 0.5; } return s; };

  // ---------- Texturas ----------
  function texTierra() {               // {dia, nubes}: océanos, continentes, hielo polar y nubes
    const W = 512, H = 256, cD = cv(W, H), cC = cv(W, 128), gD = cD.getContext('2d'), gC = cC.getContext('2d'), iD = gD.createImageData(W, H), iC = gC.createImageData(W, 128);
    for (let y = 0; y < H; y++) {
      const lat = (0.5 - y / H) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < W; x++) {
        const lon = x / W * TAU, X = cl * Math.cos(lon), Z = cl * Math.sin(lon), k = (y * W + x) * 4;
        const e = fbm(X * 2.2 + 3.1, Y * 2.2, Z * 2.2, 5), hielo = Math.abs(Y) > 0.86 + (e - 0.5) * 0.15;
        let R, G, Bc;
        if (hielo) { R = 238; G = 243; Bc = 250; }
        else if (e > 0.52) {
          const m = fbm(X * 3 + 9, Y * 3, Z * 3, 3), alto = clamp((e - 0.62) * 6, 0, 1);
          if (m < 0.44 && Math.abs(Y) < 0.6) { R = 178; G = 150; Bc = 98; } else { R = 38; G = 96; Bc = 52; }
          R += alto * 70; G += alto * 55; Bc += alto * 50;
        } else { const d = clamp((0.52 - e) * 4, 0, 1); R = 20 - d * 14; G = 82 - d * 58; Bc = 160 - d * 90; }
        iD.data[k] = R; iD.data[k + 1] = G; iD.data[k + 2] = Bc; iD.data[k + 3] = 255;
      }
    }
    for (let y = 0; y < 128; y++) { const lat = (0.5 - y / 128) * Math.PI, cl = Math.cos(lat), Y = Math.sin(lat);
      for (let x = 0; x < W; x++) { const lon = x / W * TAU, k = (y * W + x) * 4, n = fbm(cl * Math.cos(lon) * 3.2 + 7, Y * 4.4, cl * Math.sin(lon) * 3.2 + 2, 5);
        iC.data[k] = iC.data[k + 1] = iC.data[k + 2] = 255; iC.data[k + 3] = clamp((n - 0.5) * 3.4, 0, 1) * 235; } }
    gD.putImageData(iD, 0, 0); gC.putImageData(iC, 0, 0);
    return {dia: tx(cD), nubes: tx(cC)};
  }
  function texCielo() {                // Vía Láctea con gas de colores y estrellas
    const r = semillado(41), c = cv(2048, 1024), g = c.getContext('2d'); g.fillStyle = '#01020a'; g.fillRect(0, 0, 2048, 1024);
    const banda = x => 512 + Math.sin(x / 2048 * TAU) * 170, pal = ['70,45,120', '25,65,130', '130,35,75', '35,100,120', '100,80,45'];
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 220; i++) { const x = r() * 2048, y = banda(x) + (r() - 0.5) * r() * 440, rd = 60 + r() * 200, col = pal[Math.floor(r() * pal.length)], f = g.createRadialGradient(x, y, 0, x, y, rd);
      f.addColorStop(0, `rgba(${col},0.085)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(x - rd, y - rd, rd * 2, rd * 2); }
    for (let i = 0; i < 7000; i++) { const x = r() * 2048, y = clamp(banda(x) + (r() - 0.5) * (r() < 0.72 ? 200 : 1000), 0, 1023), b = Math.pow(r(), 3), s = 0.6 + b * 1.7;
      g.fillStyle = `rgba(255,${240 + Math.floor(r() * 15)},${220 + Math.floor(r() * 35)},${0.12 + 0.88 * b})`; g.fillRect(x, y, s, s); }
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
  function texPanelSolar() {           // celdas solares de la estación
    const c = cv(128, 256), g = c.getContext('2d'); g.fillStyle = '#10265a'; g.fillRect(0, 0, 128, 256);
    g.strokeStyle = '#c9a84a'; g.lineWidth = 1.5; for (let x = 0; x <= 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 0; y <= 256; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
    return tx(c);
  }
  const texPiso = () => una('piso', () => {                     // placas de metal con remaches y rejilla
    const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#0d0f14'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128, y = j * 128, f = g.createLinearGradient(x, y, x + 128, y + 128); f.addColorStop(0, '#1d2029'); f.addColorStop(1, '#12141b'); g.fillStyle = f; g.fillRect(x + 3, y + 3, 122, 122);
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1; for (let k = 14; k < 120; k += 8) { g.beginPath(); g.moveTo(x + k, y + 12); g.lineTo(x + k, y + 116); g.stroke(); }
      g.fillStyle = '#323744'; [[9, 9], [119, 9], [9, 119], [119, 119]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a, y + b, 3, 0, TAU); g.fill(); }); }
    return tx(c);
  });
  const texPared = () => una('pared', () => {                   // paneles con juntas, ventilas y una línea roja
    const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#1a1e28'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 256, y = j * 256, f = g.createLinearGradient(x, y, x, y + 256); f.addColorStop(0, '#222733'); f.addColorStop(1, '#171a23'); g.fillStyle = f; g.fillRect(x + 4, y + 4, 248, 248);
      g.fillStyle = '#0d0f14'; for (let k = 0; k < 6; k++) g.fillRect(x + 150, y + 30 + k * 9, 80, 4);                 // ventila
      g.fillStyle = '#2d3240'; [[12, 12], [244, 12], [12, 244], [244, 244]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a, y + b, 3, 0, TAU); g.fill(); }); }
    g.fillStyle = '#7a1620'; g.fillRect(0, 252, 512, 8);
    return tx(c);
  });
  const texLogoPiso = () => una('logoPiso', () => {              // disco negro con aro rojo y KD (como el logo de marca)
    const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#050507'; g.beginPath(); g.arc(256, 256, 250, 0, TAU); g.fill();
    g.strokeStyle = '#d6202f'; g.lineWidth = 26; g.beginPath(); g.arc(256, 256, 226, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 196, 0, TAU); g.stroke();
    g.fillStyle = '#d6202f'; g.font = 'italic 900 210px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KD', 256, 266);
    return tx(c);
  });

  // ---------- Pantallas animadas (se dibujan en un canvas unas 12 veces por segundo) ----------
  const TXT = () => { try { return {t: String(KD.fields.get('global', KD.props.fields[0])), s: String(KD.fields.get('global', KD.props.fields[1]))}; } catch (e) { return {t: 'KROM DIGITAL', s: 'Marketing que se nota'}; } };
  const CIAN = '70,220,255', BLIPS = [[0.6, 0.55], [1.9, 0.78], [2.8, 0.35], [3.7, 0.66], [4.6, 0.85], [5.4, 0.45], [0.2, 0.9]];
  const fit = (g, txt, maxW, px, peso = '800') => { g.font = `${peso} ${px}px Arial, sans-serif`; const w = g.measureText(txt).width; if (w > maxW) { px = Math.floor(px * maxW / w); g.font = `${peso} ${px}px Arial, sans-serif`; } return px; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const DIBUJO = {
    radar(g, W, H, t, al) {
      g.fillStyle = al ? '#1c0509' : '#04121c'; g.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2 + 10, R = Math.min(W, H) * 0.42, col = al ? '255,80,90' : CIAN, a = t * 1.6;
      g.strokeStyle = `rgba(${col},0.55)`; g.lineWidth = 2; [1, 0.75, 0.5, 0.25].forEach(k => { g.beginPath(); g.arc(cx, cy, R * k, 0, TAU); g.stroke(); });
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      for (let i = 0; i < 22; i++) { const aa = a - i * 0.05; g.fillStyle = `rgba(${al ? '255,70,80' : '80,255,200'},${0.22 * (1 - i / 22)})`; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, aa - 0.05, aa); g.closePath(); g.fill(); }
      g.strokeStyle = al ? 'rgba(255,150,150,.95)' : 'rgba(140,255,220,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
      BLIPS.forEach(([ang, d]) => { const dd = ((a - ang) % TAU + TAU) % TAU, br = Math.max(0, 1 - dd / TAU * 1.5); g.fillStyle = `rgba(255,${al ? 120 : 210},90,${0.15 + 0.85 * br})`; g.beginPath(); g.arc(cx + Math.cos(ang) * R * d, cy + Math.sin(ang) * R * d, 6 + 4 * br, 0, TAU); g.fill(); });
      g.fillStyle = '#d6202f'; g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fill();
      g.fillStyle = `rgba(${col},0.9)`; g.font = '700 22px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('RADAR', 14, 10);
    },
    datos(g, W, H, t, al) {
      const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, al ? '#2a0a10' : '#0b1b36'); f.addColorStop(1, '#060a14'); g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.fillStyle = '#d6202f'; g.fillRect(0, 0, W, H * 0.17); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; fit(g, TXT().t, W - 30, Math.floor(H * 0.11), '900'); g.fillText(TXT().t, 16, H * 0.085);
      const filas = ['MOTORES', 'OXÍGENO', 'ENERGÍA', 'ESCUDOS', 'COMUNICACIÓN'], h0 = H * 0.2, paso = (H - h0 - 8) / filas.length;
      filas.forEach((n, i) => { const y = h0 + i * paso + paso / 2, v = al && i === 3 ? 0.18 + 0.1 * Math.sin(t * 8) : 0.62 + 0.34 * Math.sin(t * (0.5 + i * 0.23) + i * 1.7);
        g.fillStyle = '#9fb3d9'; g.font = `700 ${Math.floor(paso * 0.42)}px Arial, sans-serif`; g.fillText(n, 16, y);
        g.fillStyle = '#1c2540'; rr(g, W * 0.42, y - paso * 0.17, W * 0.52, paso * 0.34, 6); g.fill();
        g.fillStyle = v < 0.3 ? '#ff3a46' : i % 2 ? '#2ee6a6' : '#4aa8ff'; rr(g, W * 0.42, y - paso * 0.17, Math.max(8, W * 0.52 * v), paso * 0.34, 6); g.fill(); });
    },
    grafica(g, W, H, t, al) {
      const f = g.createLinearGradient(0, 0, W, H); f.addColorStop(0, al ? '#2a0a10' : '#0e2350'); f.addColorStop(1, '#081230'); g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `900 ${Math.floor(H * 0.1)}px Arial, sans-serif`; g.fillText('ENERGÍA', 14, H * 0.1);
      g.textAlign = 'right'; g.fillStyle = '#d6202f'; g.font = `900 ${Math.floor(H * 0.17)}px Arial, sans-serif`; g.fillText('+128%', W - 14, H * 0.12);
      const n = 9, bw = (W - 40) / n; for (let i = 0; i < n; i++) { const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.7 + i * 0.8)), h = a * H * 0.58; g.fillStyle = i % 2 ? '#fff' : '#d6202f'; rr(g, 20 + i * bw + 3, H - 16 - h, bw - 8, h, 4); g.fill(); }
      g.strokeStyle = '#4aa8ff'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 30; i++) { const x = 20 + (W - 40) * i / 30, y = H * 0.36 + Math.sin(i * 0.5 + t * 1.4) * H * 0.07; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    },
    planeta(g, W, H, t, al) {
      g.fillStyle = al ? '#1c0509' : '#04101c'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H / 2 + 6, R = Math.min(W, H) * 0.36, col = al ? '255,90,100' : CIAN;
      g.strokeStyle = `rgba(${col},0.8)`; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      for (let k = 0; k < 6; k++) { const rx = Math.abs(Math.cos(k * Math.PI / 6 + t * 0.5)) * R; g.beginPath(); g.ellipse(cx, cy, Math.max(1, rx), R, 0, 0, TAU); g.stroke(); }
      for (let k = -2; k <= 2; k++) { const yy = cy + k * R * 0.32, rx = Math.sqrt(Math.max(0, R * R - (k * R * 0.32) ** 2)); g.beginPath(); g.ellipse(cx, yy, rx, rx * 0.16, 0, 0, TAU); g.stroke(); }
      const sy = cy - R + ((t * 40) % (R * 2)); g.fillStyle = `rgba(${col},0.35)`; g.fillRect(cx - R, sy, R * 2, 4);
      g.fillStyle = `rgba(${col},0.95)`; g.font = '700 20px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('ÓRBITA BAJA', 14, 10); g.fillText(al ? 'ALTITUD CRÍTICA' : 'ALT. 408 km', 14, H - 30);
    },
    alerta(g, W, H, t) {
      const on = Math.floor(t * 3) % 2 === 0; g.fillStyle = on ? '#8a0f1b' : '#3a0509'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.floor(H * 0.3)}px Arial, sans-serif`; g.fillText('ALERTA', W / 2, H * 0.4);
      g.font = `700 ${Math.floor(H * 0.12)}px Arial, sans-serif`; g.fillText('REVISAR SISTEMAS', W / 2, H * 0.72);
    }
  };
  function pantalla(tipo, w, h, alt) {                                     // alt = true: en alerta roja esta pantalla muestra el cartel "ALERTA"
    const W = 512, H = Math.round(512 * h / w), c = cv(W, H), g = c.getContext('2d'), tex = tx(c);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex}));
    let key = null;
    return {mesh, tick(t, alerta) { const k = Math.floor(t * 12) + (alerta ? 1e5 : 0); if (k === key) return; key = k; DIBUJO[alerta && alt ? 'alerta' : tipo](g, W, H, t, alerta); tex.needsUpdate = true; }};
  }

  // ---------- Sombreadores: Tierra iluminada por el Sol y atmósfera que brilla en el borde ----------
  const SOL = V3(0.8, 0.36, 0.3).normalize();                          // de dónde llega la luz del Sol a la Tierra
  const VS_T = 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const tierraMat = (mapa, nube) => new THREE.ShaderMaterial({uniforms: {mapa: {value: mapa}, sol: {value: SOL.clone()}}, vertexShader: VS_T, transparent: !!nube, depthWrite: !nube, fog: false,
    fragmentShader: 'uniform sampler2D mapa; uniform vec3 sol; varying vec2 vUv; varying vec3 vN; void main(){ float d = dot(normalize(vN), normalize(sol)); float l = smoothstep(-0.12, 0.38, d); vec4 c = texture2D(mapa, vUv); ' +
      (nube ? 'gl_FragColor = vec4(vec3(1.0) * (0.05 + 0.98 * l), c.a);' : 'gl_FragColor = vec4(mix(vec3(0.012, 0.02, 0.05), c.rgb * 1.05, l), 1.0);') + ' }'});
  const atmosferaMat = () => new THREE.ShaderMaterial({uniforms: {sol: {value: SOL.clone()}}, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(normalMatrix * normal); vW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 sol; varying vec3 vN; varying vec3 vW; void main(){ float i = pow(clamp(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 3.0); float l = 0.25 + 0.75 * smoothstep(-0.4, 0.6, dot(normalize(vW), normalize(sol))); gl_FragColor = vec4(vec3(0.32, 0.62, 1.0) * i * l * 2.2, 1.0); }'});

  // ---------- Objetos de la cabina ----------
  function silla(x, z, yaw) {          // sillón de piloto: el frente mira hacia -z (la ventana)
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw;
    const cuero = mat(0x1b1d25, 0.3, 0.55), rojo = mat(ROJO, 0.3, 0.45), metal = mat(0x9aa0a8, 0.8, 0.3);
    proyecta(put(g, new THREE.CylinderGeometry(0.55, 0.7, 0.12, 24), metal, 0, 0.06, 0)); proyecta(put(g, new THREE.CylinderGeometry(0.12, 0.12, 1.1, 12), metal, 0, 0.65, 0));
    proyecta(put(g, B(1.7, 0.3, 1.6), cuero, 0, 1.35, 0)); put(g, B(1.5, 0.05, 0.05), glow(ROJO), 0, 1.52, -0.8);
    proyecta(put(g, B(1.6, 2.6, 0.3), cuero, 0, 2.8, 0.8)); proyecta(put(g, B(1.0, 0.7, 0.28), rojo, 0, 4.3, 0.82));
    [-1, 1].forEach(s => { proyecta(put(g, B(0.2, 0.2, 1.2), metal, s * 1.0, 1.9, -0.1)); proyecta(put(g, B(0.2, 0.9, 0.2), metal, s * 1.0, 1.5, 0.45)); });
    return g;
  }
  function holograma(x, z) {           // pedestal con el logo KD girando en rojo
    const g = new THREE.Group(); g.position.set(x, 0, z);
    proyecta(put(g, new THREE.CylinderGeometry(0.9, 1.1, 0.7, 32), mat(0x1c2029, 0.6, 0.35), 0, 0.35, 0));
    const aro = put(g, new THREE.TorusGeometry(0.78, 0.05, 8, 40), glow(ROJO), 0, 0.72, 0); aro.rotation.x = Math.PI / 2;
    const haz = put(g, new THREE.CylinderGeometry(1.0, 0.7, 2.6, 32, 1, true), aditivo(0xff3a46, 0.07), 0, 2.05, 0); haz.material.side = THREE.DoubleSide;
    const logo = new THREE.Group(); logo.position.y = 3.3; g.add(logo);
    const kd = KD.makeKD(aditivo(0xff5a64, 0.85)); kd.scale.setScalar(0.9); kd.traverse(o => { o.castShadow = false; }); logo.add(kd);   // el holograma es luz: no hace sombra
    const anillos = [0, 1].map(i => { const a = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.15, 0.015, 6, 64), aditivo(0x6fe0ff, 0.55)); a.rotation.x = Math.PI / 2; logo.add(a); return a; });
    const hl = halo(0xff3a46, 4.2, 0.35); hl.position.y = 3.3; g.add(hl);
    return {g, logo, anillos};
  }
  function faro(x, y, z) {             // luz giratoria de alerta (apagada hasta que se activa la alerta roja)
    const g = new THREE.Group(); g.position.set(x, y, z);
    put(g, new THREE.CylinderGeometry(0.3, 0.38, 0.3, 16), mat(0x20242d, 0.6, 0.4), 0, 0.15, 0);
    put(g, new THREE.SphereGeometry(0.26, 16, 12), glow(0xff2a38), 0, 0.42, 0);
    const haz = new THREE.Mesh(new THREE.ConeGeometry(2.0, 7.5, 24, 1, true), aditivo(0xff2a38, 0.16)); haz.material.side = THREE.DoubleSide; haz.rotation.z = Math.PI / 2; haz.position.set(3.75, 0.42, 0);
    const brazo = new THREE.Group(); brazo.add(haz); g.add(brazo);
    const luz = new THREE.PointLight(0xff2a38, 0, 18); luz.position.set(0, -0.8, 0); g.add(luz);
    return {g, brazo, luz};
  }
  function estacionLejana() {          // estación espacial que pasa por la ventana (módulos, truss largo y 4 paneles solares)
    const g = new THREE.Group(), metal = mat(0xc9ced8, 0.6, 0.4), oscuro = mat(0x20242d, 0.5, 0.5), panel = new THREE.MeshStandardMaterial({map: texPanelSolar(), metalness: 0.5, roughness: 0.4, emissive: 0x0a1a3a});
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 20), metal); m.rotation.z = Math.PI / 2; g.add(m);
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7, 20), metal); m2.rotation.x = Math.PI / 2; g.add(m2);
    g.add(new THREE.Mesh(B(34, 0.5, 0.5), oscuro));
    [-14, -7, 7, 14].forEach(x => { [-1, 1].forEach(s => { const p = new THREE.Mesh(B(5, 0.12, 10), panel); p.position.set(x, 0, s * 6.2); g.add(p); }); });
    const l = halo(0xff3a46, 3, 0.9); l.position.set(0, 1.9, 0); g.add(l); g.scale.setScalar(2.2); return g;
  }
  function objetos(S, r) {             // objetos que flotan en gravedad cero: taza, tableta, pluma, monedas KD y gotas de agua
    const lista = [], add = (m, rad) => { S.props.add(m); lista.push({m, rad, p: V3(), v: V3(), w: V3()}); };
    const taza = new THREE.Group(); proyecta(put(taza, new THREE.CylinderGeometry(0.3, 0.26, 0.5, 20), mat(ROJO, 0.2, 0.4), 0, 0, 0)); put(taza, new THREE.TorusGeometry(0.18, 0.04, 8, 14, Math.PI), mat(ROJO, 0.2, 0.4), 0.3, 0, 0); add(taza, 0.5);
    const tab = new THREE.Group(); proyecta(put(tab, B(0.9, 0.06, 0.6), mat(0x1a1a20, 0.6, 0.3), 0, 0, 0)); put(tab, B(0.8, 0.02, 0.5), glow(0x7fb2ff), 0, 0.035, 0); add(tab, 0.55);
    const plu = new THREE.Group(); proyecta(put(plu, new THREE.CylinderGeometry(0.04, 0.04, 0.9, 10), mat(0xd7dbe0, 0.8, 0.3), 0, 0, 0)); put(plu, new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), mat(ROJO, 0.3, 0.4), 0, 0.35, 0); add(plu, 0.45);
    [0, 1].forEach(() => { const g = new THREE.Group(), d = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32); d.rotateX(Math.PI / 2); proyecta(put(g, d, mat(0x050507, 0.6, 0.2), 0, 0, 0));
      put(g, new THREE.TorusGeometry(0.28, 0.03, 8, 32), glow(ROJO), 0, 0, 0.03); const kd = KD.makeKD(glow(KD.config.LOGO)); if (KD.italic) KD.italic(kd, 0.08, 0.03); g.add(kd); add(g, 0.34); });
    const agua = new THREE.MeshStandardMaterial({color: 0x8fd0ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55});
    [0.14, 0.2, 0.28].forEach(rd => { const g = new THREE.Group(); put(g, new THREE.SphereGeometry(rd, 24, 16), agua, 0, 0, 0); add(g, rd * 1.1); });
    return lista;
  }

  // ---------- Cámaras ----------
  // KD está en (0, 0, 0) mirando hacia +z (la ventana queda detrás de él, en z = -9). `centro` sigue su deriva en gravedad cero.
  let centro = V3(0, 2.6, 0);
  const TOMAS = {
    frontal:    (t, c) => { c.fov = 38; c.position.set(Math.sin(t * 0.3) * 1.4, centro.y + 1.9, 12.5); c.lookAt(centro.x, centro.y + 0.5, 0); },
    orbita:     (t, c) => { const a = Math.sin(t * 0.22) * 1.15; c.fov = 42; c.position.set(Math.sin(a) * 8.5, centro.y + 1.6 + Math.sin(t * 0.5) * 0.5, Math.cos(a) * 8.5); c.lookAt(centro.x, centro.y + 0.4, centro.z); },
    hombro:     (t, c) => { c.fov = 48; c.position.set(2.3, centro.y + 2.2, 2.2); c.lookAt(-0.8 + Math.sin(t * 0.3) * 1.0, 4.6, -9); },
    consola:    (t, c) => { c.fov = 44; c.position.set(-2.2 + Math.sin(t * 0.4) * 0.5, 4.4, 5.0); c.lookAt(-8.6, 3.6, -1.6); },
    holo:       (t, c) => { c.fov = 36; c.position.set(-1.0 + Math.sin(t * 0.4) * 0.4, 3.9, 3.2); c.lookAt(-5.0, 3.3, -3.2); },
    heroe:      (t, c) => { c.fov = 50; c.position.set(2.4, 0.9, 8.5); c.lookAt(centro.x, centro.y + 1.4, 0); },
    cenital:    (t, c) => { c.fov = 50; c.position.set(Math.sin(t * 0.2) * 1.5, 10.3, 2.5); c.up.set(0, 0, -1); c.lookAt(centro.x, 0.5, 0); },
    panoramica: (t, c) => { c.fov = 60; c.position.set(-5.4, 5.9, 3.0); c.lookAt(-1.0 + Math.sin(t * 0.35) * 5.5, 4.3, -9); },
    rincon:     (t, c) => { c.fov = 55; c.position.set(-7.2, 6.4, 11.5); c.lookAt(0, 3.4, -2.5); },
    espalda:    (t, c) => { c.fov = 46; c.position.set(1.8, centro.y + 1.2, -6.2); c.lookAt(centro.x, centro.y + 0.6, 4); }
  };
  const AUTO = [[0, 'frontal'], [3, 'hombro'], [6, 'consola'], [9, 'orbita'], [12, 'holo'], [14.5, 'panoramica'], [17.5, 'cenital'], [19.7, 'heroe'], [22.3, 'frontal']];
  const OPCIONES = [['auto', 'Automática (cortes)'], ['frontal', 'De frente'], ['orbita', 'Órbita'], ['hombro', 'Hacia la ventana'], ['consola', 'Consola lateral'], ['holo', 'Holograma KD'],
                    ['heroe', 'Héroe (contrapicado)'], ['cenital', 'Desde el techo'], ['panoramica', 'Panorámica de la ventana'], ['rincon', 'Esquina (toda la cabina)'], ['espalda', 'Desde la ventana']];

  // ---------- Guiones de gestos ----------
  const TL_NORMAL = [
    {at: 0.8, gesture: 'saludar', dur: 2.4}, {at: 3.6, gesture: 'senalar', dur: 2.4}, {at: 6.4, gesture: 'pensar', dur: 2.4}, {at: 9.5, gesture: 'apuntar', dur: 2.4}, {at: 12.5, gesture: 'asentir', dur: 1.6},
    {at: 14.8, gesture: 'sorpresa', dur: 1.6}, {at: 17.6, gesture: 'celebrar', dur: 2.6}, {at: 20.2, gesture: 'saludar', dur: 2.0}, {at: 22.4, gesture: 'reverencia', dur: 1.4}
  ];
  const TL_CERO = [
    {at: 0.01, gesture: 'flotar', dur: 24}, {at: 0.8, gesture: 'saludar', dur: 2.4}, {at: 3.6, gesture: 'senalar', dur: 2.4}, {at: 6.4, gesture: 'pensar', dur: 2.4}, {at: 9.5, gesture: 'apuntar', dur: 2.4},
    {at: 12.5, gesture: 'asentir', dur: 1.6}, {at: 14.8, gesture: 'sorpresa', dur: 1.6}, {at: 17.6, gesture: 'saludar', dur: 2.4}, {at: 20.2, gesture: 'saludar', dur: 2.0}, {at: 22.4, gesture: 'reverencia', dur: 1.4}
  ];

  // ---------- Estado ----------
  let mundo, ext, tierra, nubes, estr, estacion, pantallas, beacons, holo, flot, label, label2, luzSol, luzAlerta, ultT = 0, ultBip = -9, alertaOn = false, ceroOn = false;
  const est = {alerta: false};

  function reiniciarObjetos() {        // coloca los objetos flotantes alrededor de KD (misma posición cada vez que se reinicia)
    if (!flot) return; const r = semillado(7);
    flot.forEach(o => { let d; do { o.p.set((r() - 0.5) * 12, 3 + (r() - 0.5) * 6, (r() - 0.5) * 12); d = Math.hypot(o.p.x, o.p.z) + Math.abs(o.p.y - 5.2) * 0.4; } while (d < 3.4);
      o.v.set((r() - 0.5) * 1.1, (r() - 0.5) * 0.9, (r() - 0.5) * 1.1); o.w.set((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3); o.m.position.copy(o.p); o.m.rotation.set(r() * 6, r() * 6, r() * 6); });
  }

  KD.scenes.nave = {
    title: 'KD en la nave espacial',
    duration: 24,
    background: 0x01020a,
    fog: [1500, 3000],                 // en el espacio no hay neblina (esto solo evita que el fondo se corte)
    ownBackground: true,
    hideFloor: true,
    fields: [{id: 'marca', label: 'Título', value: 'KROM DIGITAL'}, {id: 'sub', label: 'Subtítulo', value: 'Misión KD-1', tone: 'plano'}],
    toggles: [{id: 'cero', label: 'Gravedad cero', value: false}, {id: 'objetos', label: 'Objetos flotando', value: true}, {id: 'alerta', label: 'Alerta roja', value: false},
              {id: 'estacion', label: 'Estación afuera', value: true}, {id: 'holo', label: 'Holograma KD', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: OPCIONES}],
    timeline: TL_NORMAL,

    setup(S) {
      ANI = S.renderer.capabilities.getMaxAnisotropy();
      ceroOn = S.on('cero'); est.alerta = alertaOn = S.on('alerta'); this.timeline = ceroOn ? TL_CERO : TL_NORMAL;
      KD.espacio.sx = KD.espacio.sy = KD.espacio.sz = 0; ultT = 0; ultBip = -9; flot = null; estacion = null; holo = null; beacons = [];
      S.camera.near = 0.3; S.camera.far = 3200; S.camera.updateProjectionMatrix();
      Object.assign(S.rig.base, {x: 0, y: 0, z: 0, yaw: 0, scale: 1}); centro.set(0, 2.6, 0);

      // ----- luz: la del Sol entra por la ventana y proyecta los marcos en el piso; el resto son pantallas, tiras rojas y luces del techo -----
      const L = S.lights; L.amb.color.set(0x7c8fb8); L.amb.intensity = 0.5; L.key.color.set(0xfff0d8); L.key.intensity = 1.7; L.key.position.set(6, 8, -10); L.back.intensity = 0; L.rim.intensity = 0;
      const sh = L.key.shadow.camera; Object.assign(sh, {left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 60}); sh.updateProjectionMatrix();
      S.props.add(new THREE.HemisphereLight(0x9bb6ff, 0x1a1020, 0.45));
      const pl = (c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d); l.position.set(x, y, z); S.props.add(l); return l; };
      pl(0x4aa8ff, 1.1, 16, -7, 4.5, -1.5); pl(0x4aa8ff, 1.0, 16, 7, 4.5, -1.5); pl(0xffe2c0, 0.8, 22, 0, 10, 3); pl(0xd6202f, 0.9, 14, 0, 0.8, -6);
      luzAlerta = pl(0xff2a38, 0, 30, 0, 6, 2);

      mundo = new THREE.Group(); S.props.add(mundo);

      // ===== AFUERA: Tierra, Sol, estrellas y estación (detrás de la ventana, en z negativo) =====
      ext = new THREE.Group(); mundo.add(ext);
      put(ext, new THREE.SphereGeometry(1500, 48, 24), new THREE.MeshBasicMaterial({map: una('cielo', texCielo), side: THREE.BackSide, fog: false}), 0, 0, 0);
      const r = semillado(9), mk = (n, size, op) => { const pos = [], col = [], c = new THREE.Color();
        for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), R = 1200; pos.push(Math.cos(a) * s * R, u * R, Math.sin(a) * s * R); c.setHSL([0.6, 0.1, 0.08, 0.55][Math.floor(r() * 4)], 0.5, 0.75 + r() * 0.25); col.push(c.r, c.g, c.b); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const m = new THREE.Points(g, new THREE.PointsMaterial({size, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, opacity: op, map: texBrillo(), blending: THREE.AdditiveBlending, depthWrite: false})); ext.add(m); return m; };
      estr = [mk(2600, 1.6, 0.9), mk(260, 3.4, 1)];
      const T = una('tierra', texTierra), CT = V3(-55, -103, -310), RT = 105;                      // el borde de la Tierra cruza la parte baja del vidrio
      tierra = new THREE.Mesh(new THREE.SphereGeometry(RT, 64, 40), tierraMat(T.dia)); tierra.position.copy(CT); ext.add(tierra);
      nubes = new THREE.Mesh(new THREE.SphereGeometry(RT * 1.012, 64, 40), tierraMat(T.nubes, true)); nubes.position.copy(CT); ext.add(nubes);
      const atm = new THREE.Mesh(new THREE.SphereGeometry(RT * 1.14, 64, 40), atmosferaMat()); atm.position.copy(CT); ext.add(atm);
      const sol = new THREE.Sprite(new THREE.SpriteMaterial({map: una('sol', texSol), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); sol.position.set(150, 70, -520); sol.scale.set(560, 560, 1); ext.add(sol);
      if (S.on('estacion')) { estacion = estacionLejana(); ext.add(estacion); }

      // ===== ADENTRO: el puente de mando =====
      const sala = new THREE.Group(); mundo.add(sala);
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(18, 25), new THREE.MeshStandardMaterial({map: repetir(texPiso(), 4, 5.5), metalness: 0.6, roughness: 0.4})); piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, 3.5); piso.receiveShadow = true; sala.add(piso);
      const techo = new THREE.Mesh(new THREE.PlaneGeometry(18, 25), new THREE.MeshStandardMaterial({map: repetir(texPared(), 4, 5.5), metalness: 0.5, roughness: 0.5})); techo.rotation.x = Math.PI / 2; techo.position.set(0, 11, 3.5); sala.add(techo);
      const pared = (x, z, ry, w) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 11), new THREE.MeshStandardMaterial({map: repetir(texPared(), w / 4.5, 2.4), metalness: 0.5, roughness: 0.5})); p.position.set(x, 5.5, z); p.rotation.y = ry; p.receiveShadow = true; sala.add(p); return p; };
      pared(-9, 3.5, Math.PI / 2, 25); pared(9, 3.5, -Math.PI / 2, 25); pared(0, 16, Math.PI, 18);

      // pared de la ventana (z = -9): zócalo, cabecera, pilares y dos parantes que dividen el vidrio en tres
      const marco = mat(0x14171e, 0.6, 0.4), WZ = -9;
      proyecta(put(sala, B(18, 1.6, 0.6), marco, 0, 0.8, WZ)); proyecta(put(sala, B(18, 2.8, 0.6), marco, 0, 9.6, WZ));
      [-1, 1].forEach(s => { proyecta(put(sala, B(1.5, 6.6, 0.6), marco, s * 8.25, 4.9, WZ)); proyecta(put(sala, B(0.3, 6.6, 0.5), marco, s * 3.8, 4.9, WZ + 0.05)); put(sala, B(0.06, 6.6, 0.06), glow(ROJO), s * 3.8 + (s > 0 ? -0.18 : 0.18), 4.9, WZ + 0.31); });
      put(sala, B(15, 0.07, 0.07), glow(ROJO), 0, 1.64, WZ + 0.31); put(sala, B(15, 0.07, 0.07), glow(ROJO), 0, 8.16, WZ + 0.31);
      const vidrio = put(sala, new THREE.PlaneGeometry(15, 6.6), new THREE.MeshBasicMaterial({color: 0x9ec8ff, transparent: true, opacity: 0.05, depthWrite: false}), 0, 4.9, WZ + 0.33);
      // letrero de marca en la cabecera: disco negro, aro rojo y KD (igual que la "Oficina 3")
      put(sala, new THREE.CircleGeometry(1.05, 48), aditivo(ROJO, 0.14), 0, 9.6, WZ + 0.33).scale.setScalar(1.45);
      const disco = put(sala, new THREE.CylinderGeometry(1.0, 1.0, 0.1, 48), mat(0x050507, 0.6, 0.2), 0, 9.6, WZ + 0.34); disco.rotation.x = Math.PI / 2;
      put(sala, new THREE.TorusGeometry(0.96, 0.05, 12, 60), glow(ROJO), 0, 9.6, WZ + 0.4);
      const kdL = KD.makeKD(glow(KD.config.LOGO)); if (KD.italic) KD.italic(kdL, 0.55, 0.06); kdL.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, 9.6, WZ + 0.41)); kdL.traverse(o => { o.castShadow = false; }); sala.add(kdL);

      // tablero bajo la ventana con 5 pantallas inclinadas
      proyecta(put(sala, B(17.8, 1.1, 1.5), mat(0x181b23, 0.6, 0.35), 0, 0.55, -7.95)); put(sala, B(17.8, 0.05, 0.05), glow(ROJO), 0, 1.12, -7.2);
      pantallas = [];
      [['datos', -6], ['radar', -3], ['planeta', 0], ['grafica', 3], ['datos', 6]].forEach(([tipo, x]) => { const p = pantalla(tipo, 2.7, 1.0, tipo === 'planeta'), g = new THREE.Group(); g.position.set(x, 1.38, -7.78); g.rotation.x = -0.75; p.mesh.position.set(0, 0, 0); g.add(p.mesh);
        put(g, B(2.82, 1.12, 0.05), mat(0x0a0b10, 0.5, 0.4), 0, 0, -0.03); sala.add(g); pantallas.push(p); });
      // consolas laterales con pantallas en la pared
      [-1, 1].forEach(s => {
        proyecta(put(sala, B(1.5, 2.2, 5.2), mat(0x181b23, 0.6, 0.35), s * 8.2, 1.1, -1.5)); put(sala, B(0.05, 0.05, 5.2), glow(ROJO), s * 7.46, 2.22, -1.5);
        const a = pantalla(s < 0 ? 'radar' : 'datos', 3.2, 1.3), g1 = new THREE.Group(); g1.position.set(s * 7.55, 2.5, -1.5); g1.rotation.set(0, -s * Math.PI / 2, 0); g1.rotation.x = 0; a.mesh.rotation.x = -0.5; g1.add(a.mesh); sala.add(g1); pantallas.push(a);
        const b = pantalla(s < 0 ? 'planeta' : 'grafica', 4.8, 2.6, s > 0), g2 = new THREE.Group(); g2.position.set(s * 8.93, 5.6, -1.5); g2.rotation.y = -s * Math.PI / 2; g2.add(b.mesh); put(g2, B(5.0, 2.8, 0.06), mat(0x0a0b10, 0.5, 0.4), 0, 0, -0.04); sala.add(g2); pantallas.push(b);
      });
      sala.add(silla(-3.0, -5.2, 0.22), silla(3.0, -5.2, -0.22));
      if (S.on('holo')) { holo = holograma(-5.2, -3.4); sala.add(holo.g); }

      // piso: logo de marca bajo KD, tiras rojas y borde luminoso junto al tablero
      const logoP = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshStandardMaterial({map: texLogoPiso(), transparent: true, metalness: 0.6, roughness: 0.35})); logoP.rotation.x = -Math.PI / 2; logoP.position.set(0, 0.02, 0); logoP.receiveShadow = true; sala.add(logoP);
      const anillo = put(sala, new THREE.TorusGeometry(2.95, 0.04, 8, 80), glow(ROJO), 0, 0.05, 0); anillo.rotation.x = Math.PI / 2;
      [-1, 1].forEach(s => put(sala, B(0.1, 0.03, 18), glow(ROJO), s * 5.6, 0.03, 4)); put(sala, B(17.8, 0.03, 0.1), glow(ROJO), 0, 0.03, -6.3);
      // techo: tiras de luz, costillas y ventilas
      [-4, 0, 4].forEach(x => put(sala, B(0.35, 0.05, 20), glow(0xcfe3ff), x, 10.93, 4));
      for (let z = -7; z <= 14; z += 3.5) proyecta(put(sala, B(18, 0.5, 0.4), mat(0x14171e, 0.6, 0.4), 0, 10.7, z));
      // escotilla al fondo
      const esc = new THREE.Group(); esc.position.set(0, 3.2, 15.85); esc.rotation.y = Math.PI; sala.add(esc);
      put(esc, new THREE.CircleGeometry(2.2, 48), mat(0x111319, 0.6, 0.4), 0, 0, 0.02); put(esc, new THREE.TorusGeometry(2.25, 0.16, 12, 60), mat(0x20242d, 0.7, 0.3), 0, 0, 0.05); put(esc, new THREE.TorusGeometry(1.85, 0.05, 8, 60), glow(ROJO), 0, 0, 0.08);
      [0, 1, 2, 3].forEach(i => { const b = put(esc, B(3.6, 0.2, 0.08), mat(0x2a2f3a, 0.6, 0.4), 0, 0, 0.09); b.rotation.z = i * Math.PI / 4; });
      // faros de alerta en el techo
      [[-7.6, 9.9, -6], [7.6, 9.9, -6], [-7.6, 9.9, 9], [7.6, 9.9, 9]].forEach(p => { const f = faro(...p); f.g.visible = alertaOn; sala.add(f.g); beacons.push(f); });

      // textos flotando sobre KD (suben con él en gravedad cero)
      label = KD.textPlane(S.parts('marca'), 4.4, 150); label2 = KD.textPlane(S.parts('sub'), 3.4, 80); S.props.add(label, label2);
      if (S.on('objetos') && ceroOn) { flot = objetos(S, r); reiniciarObjetos(); }
    },

    update(t, S) {
      if (t < ultT - 0.001) { ultT = 0; ultBip = -9; reiniciarObjetos(); }
      const dt = clamp(t - ultT, 0, 0.05); ultT = t; const rig = S.rig;

      // KD: de pie en el logo, o flotando con deriva suave en gravedad cero
      if (ceroOn) { rig.base.x = Math.sin(t * 0.35) * 1.1; rig.base.y = 2.4 + Math.sin(t * 0.6) * 0.4; rig.base.z = Math.cos(t * 0.3) * 0.8; }
      centro.set(rig.base.x, rig.base.y + 2.6, rig.base.z);
      const oy = ceroOn ? rig.base.y : 0;
      label.position.set(0, 6.9 + oy, -1.5); label2.position.set(0, 6.0 + oy, -1.5);
      label.scale.setScalar(Math.max(KD.easeOutBack(t - 1), 0.001)); label2.scale.setScalar(Math.max(KD.easeOutBack(t - 1.8), 0.001));

      // afuera: la Tierra gira, las nubes más rápido, las estrellas titilan y la estación cruza la ventana
      tierra.rotation.y = 1.2 + t * 0.012; nubes.rotation.y = 1.2 + t * 0.02;
      estr[0].material.opacity = 0.82 + 0.1 * Math.sin(t * 1.7); estr[1].material.opacity = 0.7 + 0.3 * Math.sin(t * 2.6);
      if (estacion) { estacion.position.set(-190 + t * 11, 24 + Math.sin(t * 0.3) * 2, -210); estacion.rotation.set(0.25, t * 0.05 + 0.5, 0.1); }

      // adentro: pantallas, holograma y alerta
      pantallas.forEach(p => p.tick(t, alertaOn));
      if (holo) { holo.logo.rotation.y = t * 0.9; holo.anillos.forEach((a, i) => { a.rotation.z = t * (0.8 + i * 0.5); a.position.y = Math.sin(t * 1.5 + i) * 0.12 + (i ? -0.5 : 0.5); }); }
      if (alertaOn) {
        const k = 0.5 + 0.5 * Math.sin(t * 6); luzAlerta.intensity = 0.4 + 1.6 * k; S.lights.amb.color.set(0x8a4a58);
        beacons.forEach((b, i) => { b.brazo.rotation.y = t * 4 + i * 1.57; b.luz.intensity = 2.2 + 2 * Math.sin(t * 4 + i * 1.57); });
        if (t - ultBip >= 2.2 && KD.audio) { ultBip = t; KD.audio.sfx('ring'); }
      }

      // gravedad cero: los objetos derivan, giran y rebotan en las paredes (y en KD, que se trata como una esfera)
      if (flot && dt > 0) flot.forEach(o => {
        o.p.addScaledVector(o.v, dt); o.m.rotation.x += o.w.x * dt; o.m.rotation.y += o.w.y * dt; o.m.rotation.z += o.w.z * dt;
        if (o.p.x < -7 + o.rad) { o.p.x = -7 + o.rad; o.v.x = Math.abs(o.v.x) * 0.92; } if (o.p.x > 7 - o.rad) { o.p.x = 7 - o.rad; o.v.x = -Math.abs(o.v.x) * 0.92; }
        if (o.p.y < 1 + o.rad) { o.p.y = 1 + o.rad; o.v.y = Math.abs(o.v.y) * 0.92; } if (o.p.y > 10 - o.rad) { o.p.y = 10 - o.rad; o.v.y = -Math.abs(o.v.y) * 0.92; }
        if (o.p.z < -6.5 + o.rad) { o.p.z = -6.5 + o.rad; o.v.z = Math.abs(o.v.z) * 0.92; } if (o.p.z > 13 - o.rad) { o.p.z = 13 - o.rad; o.v.z = -Math.abs(o.v.z) * 0.92; }
        _d.copy(o.p).sub(centro); const d = _d.length(), lim = 2.1 + o.rad;
        if (d < lim && d > 1e-4) { _d.multiplyScalar(1 / d); o.p.copy(centro).addScaledVector(_d, lim); const vn = o.v.dot(_d); if (vn < 0) o.v.addScaledVector(_d, -1.9 * vn); }
        o.m.position.copy(o.p);
      });
    },

    camera(t, cam, S) {
      cam.up.set(0, 1, 0);
      const sel = S.opt('camara') || 'auto'; let nombre = sel === 'auto' ? AUTO[0][1] : sel;
      if (sel === 'auto') AUTO.forEach(([desde, toma]) => { if (t >= desde) nombre = toma; });
      if (nombre === 'holo' && !S.on('holo')) nombre = 'rincon';
      (TOMAS[nombre] || TOMAS.frontal)(t, cam, S);
    }
  };
  const _d = V3();
})();