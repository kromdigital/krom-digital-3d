// ESCENA: "Escriba medieval" — KD escribe en un libro con una pluma gigante. Cámara en órbita suave, funk y destellos.
// Instalar: js/scenes/escriba.js y en index.html: <script src="js/scenes/escriba.js"></script>
(function () {
  const PI = Math.PI, TAU = PI * 2, DUR = 14.5, RAPIDO = 30 / DUR, PASO = 60 / 105 / 4;
  const lim = v => Math.max(0, Math.min(1, v)), suave = (a, b, x) => { const k = lim((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.85, ...extra});
  const put = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const caja = (p, w, h, d, m, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const cil = (p, r1, r2, h, m, x, y, z, n = 24) => put(p, new THREE.CylinderGeometry(r1, r2, h, n), m, x, y, z);
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  let ST = null;

  // ---------- Escritura: la punta de la pluma sigue a las letras ----------
  const CAMPOS = ['hoy yo quiero una nalgona', 'tetona chichona llena de', 'silicona creo que si sigo', 'escribiendo esto me', 'van a funar'].map((value, i) => ({id: 't' + (i + 1), label: 'Texto ' + (i + 1), value}));
  const TINTERO = V(1.45, 2.95, 1.0), DIR = V(0.6, 0.72, -0.35).normalize();
  const mojando = t => Math.max(...[0, 6.6].map(a => Math.sin(lim((t - a) / 0.8) * PI)));
  function escribir(t) {                                  // dibuja la página y devuelve dónde está la punta
    const g = ST.pagina.image.getContext('2d'), texto = ST.lineas.join(' ');
    const activo = Math.max(0, t - 0.6 - Math.max(0, Math.min(0.8, t - 6.6)));                  // no escribe mientras moja la pluma
    g.fillStyle = '#ead9ae'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#2a1608'; g.textBaseline = 'alphabetic';
    g.font = 'italic 700 23px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive';
    const filas = [''];
    texto.split(' ').forEach(p => { const i = filas.length - 1, x = (filas[i] + ' ' + p).trim(); if (g.measureText(x).width > 222 && filas[i]) filas.push(p); else filas[i] = x; });
    let quedan = Math.floor(activo * filas.join('').length / 11.6), u = 0.1, v = 0.22;
    const paso = Math.min(34, 240 / filas.length);
    filas.forEach((f, n) => { const y = 62 + n * paso, parte = f.slice(0, Math.max(0, quedan)); g.fillText(parte, 18, y, 222);
      if (quedan > 0) { u = (18 + Math.min(222, g.measureText(parte).width)) / 256; v = y / 320; } quedan -= f.length; });
    ST.pagina.needsUpdate = true;
    const garabato = quedan < 0 ? 1 : 0.3;                  // trazos pequeños
    return V(1.06 - u * 1.0 + Math.sin(t * 23) * 0.025 * garabato, 2.34 + Math.abs(Math.sin(t * 17)) * 0.03, 2.0 - v * 1.3 + Math.cos(t * 19) * 0.03 * garabato);
  }
  const punta = t => { const p = ST.punto || V(0.6, 2.34, 1.4), k = mojando(t); return p.clone().lerp(TINTERO, k).add(V(0, Math.sin(k * PI) * 0.35, 0)); };

  KD.gestures.escriba = (r, t, w) => {
    if (!r.legs) return;
    const enEscena = ST && ST.S.current === KD.scenes.escriba;
    if (enEscena) w = 1;
    [r.legs.L, r.legs.R].forEach((p, i) => { r.to(p.hip, 'x', -1.57, w); r.to(p.hip, 'z', i ? 0.1 : -0.1, w); r.to(p.knee, 'x', i ? 1.5 : 1.35, w); });
    const mira = suave(13.2, 13.7, t);                                // levanta la vista a la cámara
    r.to(r.head, 'x', (0.36 + Math.sin(t * 2) * 0.03) * (1 - mira) - 0.05 * mira, w);
    r.to(r.head, 'y', 0.2 + Math.sin(t * 1.3) * 0.12 + mojando(t) * 0.3 - 0.2 * mira, w); r.to(r.head, 'z', Math.sin(t * PI / (PASO * 4)) * 0.07, w);   // cabecea al ritmo
    r.to(r.root, 'x', 0.05, w);
    if (!enEscena) { [r.armL, r.armR].forEach(a => { r.to(a.sh, 'x', -0.9, w); r.to(a.el, 'x', -0.7, w); }); return; }
    Object.assign(r.base, {x: 0, y: 0.15, z: 0, yaw: 0, scale: 1}); r.bob = 0; r.body.y = 0;
    const mano = punta(t).addScaledVector(DIR, 0.65);
    r.alcanzar(r.armR, mano.x, mano.y, mano.z, 1); r.alcanzar(r.armL, -0.65, 2.45, 1.05, 1); r.snap();
  };

  // ---------- La sala ----------
  function piedra(seg) {                                  // bloque esculpido e irregular
    const geo = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = 1 - 0.18 * (x * x * y * y + y * y * z * z + x * x * z * z) * 4, n = 1 + (azar(Math.round(x * 40) * 3 + Math.round(y * 40) * 17 + Math.round(z * 40) * 71) - 0.5) * 0.09;
      P.setXYZ(i, x * r * n, y * r * n, z * r * n); }
    geo.computeVertexNormals(); return geo;
  }
  function sala(mundo) {
    const grano = lienzo(128, 128, g => { g.fillStyle = '#b8b0a4'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = azar(i) > 0.5 ? 'rgba(60,50,40,0.35)' : 'rgba(255,250,235,0.3)'; g.fillRect(azar(i + 1) * 128, azar(i + 2) * 128, 1 + azar(i + 3) * 2.5, 1 + azar(i + 4) * 2); } });
    const d = new THREE.Object3D(), c = new THREE.Color();
    const bloques = (n, colocar, tono) => { const m = new THREE.InstancedMesh(piedra(5), mat(0xffffff, {map: grano, bumpMap: grano, bumpScale: 0.12}), n); m.receiveShadow = true;
      for (let i = 0; i < n; i++) { d.rotation.set(0, 0, 0); colocar(i); d.updateMatrix(); m.setMatrixAt(i, d.matrix); c.setHSL(0.07 + azar(i) * 0.04, 0.12, tono + azar(i + 5) * 0.2); m.setColorAt(i, c); } mundo.add(m); };
    [0, 1, 2, 3].forEach(lado => bloques(12 * 13, i => { const fila = Math.floor(i / 13), col = i % 13, x = -14 + col * 2.35 + (fila % 2) * 1.15, a = lado * PI / 2;
      d.position.set(x * Math.cos(a) - 13.5 * Math.sin(a), 0.6 + fila * 1.2, -x * Math.sin(a) - 13.5 * Math.cos(a)); d.rotation.y = a; d.scale.set(2.3, 1.15, 0.8 + azar(i + lado * 99) * 0.3); }, 0.3));
    bloques(14 * 14, i => { d.position.set(-13 + (i % 14) * 2, -0.2, -13 + Math.floor(i / 14) * 2); d.scale.set(1.95, 0.4, 1.95); }, 0.2);
    const madera = lienzo(256, 128, g => { g.fillStyle = '#6b4424'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 260; i++) { g.strokeStyle = azar(i) > 0.5 ? 'rgba(40,20,8,0.5)' : 'rgba(170,120,70,0.35)'; g.lineWidth = 1 + azar(i + 1) * 2; const y = azar(i + 2) * 128; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + azar(i) * 8 - 4, 170, y - 5, 256, y + 2); g.stroke(); } g.fillStyle = 'rgba(20,10,4,0.7)'; [42, 85].forEach(y => g.fillRect(0, y, 256, 2)); });
    const roble = mat(0xffffff, {map: madera, bumpMap: madera, bumpScale: 0.05, roughness: 0.65}), hierro = mat(0x2b2c30, {metalness: 0.8, roughness: 0.45}), oro = mat(0xd9a63c, {metalness: 0.9, roughness: 0.3});
    // mesa y silla
    caja(mundo, 6, 0.22, 2.7, roble, 0, 2.07, 2.05); caja(mundo, 5.6, 0.35, 0.15, roble, 0, 1.8, 3.2);
    [-2.7, 2.7].forEach(x => [0.95, 3.15].forEach(z => { cil(mundo, 0.2, 0.27, 2, roble, x, 1, z); put(mundo, new THREE.TorusGeometry(0.26, 0.07, 8, 24), roble, x, 0.5, z).rotation.x = PI / 2; }));
    caja(mundo, 2.6, 0.28, 1.3, roble, 0, 1.23, -0.15); caja(mundo, 2.6, 0.12, 1.2, mat(0x8a1220), 0, 1.4, -0.15);
    [-1.2, 1.2].forEach(x => { [-0.7, 0.4].forEach(z => caja(mundo, 0.22, 1.2, 0.22, roble, x, 0.6, z)); caja(mundo, 0.25, 3.8, 0.25, roble, x, 2.9, -0.75); put(mundo, new THREE.SphereGeometry(0.2, 20, 14), oro, x, 4.9, -0.75); });
    [2.3, 3.4].forEach(y => caja(mundo, 2.4, 0.3, 0.14, roble, 0, y, -0.75));
    // libro abierto
    caja(mundo, 2.45, 0.1, 1.5, mat(0x4a1a12), 0, 2.23, 1.35); [-0.56, 0.56].forEach(x => caja(mundo, 1.08, 0.07, 1.34, mat(0xd8c495), x, 2.3, 1.35)); caja(mundo, 0.04, 0.09, 1.36, mat(0x4a1a12), 0, 2.31, 1.35);
    const hoja = (map, x) => { const m = put(mundo, new THREE.PlaneGeometry(1.02, 1.3), mat(0xffffff, {map, roughness: 1, emissive: 0x2a2416}), x, 2.338, 1.35); m.rotation.set(-PI / 2, 0, PI); return m; };
    ST.pagina = lienzo(256, 320, () => {}); hoja(ST.pagina, 0.55);
    hoja(lienzo(256, 320, g => { g.fillStyle = '#ead9ae'; g.fillRect(0, 0, 256, 320); g.strokeStyle = '#8a1220'; g.lineWidth = 5; g.strokeRect(14, 14, 228, 292);
      g.fillStyle = '#8a1220'; g.font = '900 90px Georgia, serif'; g.textAlign = 'center'; g.fillText('KD', 128, 120); g.fillStyle = 'rgba(60,35,15,0.65)'; for (let i = 0; i < 9; i++) g.fillRect(34, 150 + i * 17, 188 - azar(i) * 60, 4); }), -0.55);
    // tintero, pergaminos, velas, copa y libros
    const vidrio = mat(0x1a2a5a, {transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.4});
    cil(mundo, 0.3, 0.36, 0.42, vidrio, TINTERO.x, 2.39, TINTERO.z); cil(mundo, 0.16, 0.18, 0.18, vidrio, TINTERO.x, 2.68, TINTERO.z); put(mundo, new THREE.TorusGeometry(0.17, 0.04, 8, 24), oro, TINTERO.x, 2.78, TINTERO.z).rotation.x = PI / 2;
    [[-2, 2.6, 0.4], [1.9, 2.8, -0.5]].forEach(([x, z, a]) => { const p = cil(mundo, 0.17, 0.17, 1.3, mat(0xdcc48c), x, 2.35, z); p.rotation.set(0, a, PI / 2); put(mundo, new THREE.TorusGeometry(0.18, 0.03, 8, 20), mat(0x8a1220), x, 2.35, z).rotation.y = PI / 2 + a; });
    ST.llamas = []; const fuego = new THREE.MeshBasicMaterial({color: 0xffb347}), nucleo = new THREE.MeshBasicMaterial({color: 0xfff3c0});
    const llama = (x, y, z, e) => { const g = new THREE.Group(); g.position.set(x, y, z); mundo.add(g); [[0.09, fuego], [0.05, nucleo]].forEach(([r, m]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); s.scale.y = 2.2; s.position.y = r; g.add(s); });
      const h = new THREE.Sprite(new THREE.SpriteMaterial({map: ST.brillo, color: 0xff9a30, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending})); h.scale.set(1.3, 1.3, 1); g.add(h); g.userData.e = e; g.scale.setScalar(e); ST.llamas.push(g); };
    [[-2.35, 1.5, 1], [-1.95, 1.2, 0.7], [2.5, 1.8, 0.85]].forEach(([x, z, h]) => { cil(mundo, 0.3, 0.34, 0.08, oro, x, 2.22, z); cil(mundo, 0.13, 0.14, h, mat(0xefe3c4, {emissive: 0x3a2a10}), x, 2.22 + h / 2, z); llama(x, 2.24 + h, z, 1); });
    cil(mundo, 0.22, 0.1, 0.4, oro, -1.7, 2.62, 2.7); cil(mundo, 0.04, 0.04, 0.3, oro, -1.7, 2.3, 2.7); cil(mundo, 0.2, 0.22, 0.05, oro, -1.7, 2.2, 2.7);
    [0x5a1a1a, 0x1a3a2a, 0x23294f].forEach((col, i) => caja(mundo, 1.1 - i * 0.12, 0.24, 0.8, mat(col), 2.3, 2.3 + i * 0.25, 2.75).rotation.y = i * 0.25 - 0.2);
    // chimenea
    const roca = mat(0x6d655c, {map: grano}); [-2.6, 2.6].forEach(x => caja(mundo, 1, 4.4, 1.4, roca, x, 2.2, -12.4)); caja(mundo, 7, 0.9, 1.8, roble, 0, 4.8, -12.3); caja(mundo, 4.4, 4, 0.2, mat(0x0c0806), 0, 2, -12.9);
    for (let i = 0; i < 4; i++) cil(mundo, 0.22, 0.22, 2.6, mat(0x3a2010), (i - 1.5) * 0.4, 0.35 + (i % 2) * 0.3, -12.2).rotation.set(0, i, PI / 2);
    for (let i = 0; i < 9; i++) llama((i - 4) * 0.4, 0.6, -12.2 + azar(i) * 0.4, 3 + azar(i + 1) * 3);
    // antorchas, estandartes, estantes, barriles, vigas y ventana
    [[-12.8, -7], [-12.8, 7], [12.8, -7], [12.8, 7]].forEach(([x, z]) => { cil(mundo, 0.14, 0.08, 1.4, roble, x, 4.6, z); cil(mundo, 0.28, 0.16, 0.35, hierro, x, 5.4, z); llama(x, 5.6, z, 3); });
    const tela = lienzo(128, 256, g => { g.fillStyle = '#7a0f1c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 256); g.lineTo(64, 215); g.lineTo(0, 256); g.fill(); g.strokeStyle = '#d9a63c'; g.lineWidth = 7; g.strokeRect(10, 8, 108, 195); g.fillStyle = '#f2d27a'; g.font = '900 60px Georgia, serif'; g.textAlign = 'center'; g.fillText('KD', 64, 120); });
    [-7, 7].forEach(x => { put(mundo, new THREE.PlaneGeometry(2.6, 5.4), mat(0xffffff, {map: tela, transparent: true, side: THREE.DoubleSide}), x, 7.3, -12.8); cil(mundo, 0.09, 0.09, 3.2, oro, x, 10.1, -12.7).rotation.z = PI / 2; });
    [1.5, 3.4, 5.3, 7.2].forEach((y, k) => { caja(mundo, 1.1, 0.14, 6, roble, -12.5, y, 0); if (k < 3) for (let i = 0; i < 22; i++) { const h = 1 + azar(i + k * 30) * 0.55; caja(mundo, 0.75, h, 0.22, mat([0x5a1a1a, 0x1a3a2a, 0x23294f, 0x6a4a1a][(i + k) % 4]), -12.45, y + 0.07 + h / 2, -2.75 + i * 0.26); } });
    [[10, -10], [11.3, -8], [-10, -10.5]].forEach(([x, z]) => { cil(mundo, 0.95, 0.95, 2.6, roble, x, 1.3, z); [0.4, 2.2].forEach(y => put(mundo, new THREE.TorusGeometry(0.97, 0.08, 8, 32), hierro, x, y, z).rotation.x = PI / 2); });
    [-9, 0, 9].forEach(z => caja(mundo, 28, 0.7, 0.8, roble, 0, 14.2, z));
    put(mundo, new THREE.CircleGeometry(2, 40), new THREE.MeshBasicMaterial({color: 0x6f95e8}), 12.9, 8.5, 0).rotation.y = -PI / 2;
    put(mundo, new THREE.TorusGeometry(2.05, 0.25, 10, 48), hierro, 12.85, 8.5, 0).rotation.y = PI / 2; caja(mundo, 0.12, 4, 0.12, hierro, 12.8, 8.5, 0); caja(mundo, 0.12, 0.12, 4, hierro, 12.8, 8.5, 0);
  }

  function pluma(mundo) {                                 // pluma gigante; su punta está en el origen
    const g = new THREE.Group(); mundo.add(g);
    cil(g, 0.035, 0.008, 0.5, mat(0xd9a63c, {metalness: 0.9, roughness: 0.25}), 0, 0.25, 0); cil(g, 0.06, 0.045, 4.1, mat(0xf4ead2), 0, 2.5, 0);
    const forma = new THREE.Shape(), borde = (y, lado) => lado * Math.sin(Math.min(0.98, (y - 1.2) / 3.6) * PI) * (lado > 0 ? 0.55 : 0.75);
    forma.moveTo(0, 1.2); for (let i = 1; i <= 36; i++) { const y = 1.2 + i * 0.1; forma.lineTo(borde(y, 1) * (i % 4 ? 1 : 0.7), y); }
    forma.lineTo(0, 4.9); for (let i = 35; i >= 0; i--) { const y = 1.2 + i * 0.1; forma.lineTo(borde(y, -1) * (i % 5 ? 1 : 0.65), y); }
    const barbas = lienzo(128, 256, x => { const f = x.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#c8102e'); f.addColorStop(0.45, '#ffffff'); x.fillStyle = f; x.fillRect(0, 0, 128, 256); x.strokeStyle = 'rgba(90,60,60,0.3)'; for (let y = -40; y < 300; y += 5) { x.beginPath(); x.moveTo(0, y - 30); x.lineTo(64, y); x.lineTo(128, y - 30); x.stroke(); } });
    barbas.repeat.set(1 / 1.6, 1 / 3.7); barbas.offset.set(0.5, -1.2 / 3.7);
    put(g, new THREE.ShapeGeometry(forma), mat(0xffffff, {map: barbas, side: THREE.DoubleSide, emissive: 0x2a2220}), 0, 0, 0);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), DIR); return g;
  }

  // ---------- Funk (pasa por el mezclador de audio.js para que se grabe) ----------
  let AC = null, RUIDO = null;
  const mezclador = () => KD.audio && KD.audio.salida ? KD.audio.salida() : null;
  const audio = () => { const m = mezclador(), c = (m && m.ctx) || AC || (AC = new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume(); return c; };
  function voz(fuente, c, dur, vol, filtro, f0, f1, q = 1) { const g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime, m = mezclador();
    f.type = filtro; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); fuente.connect(f).connect(g).connect(m && m.ctx === c ? m.bus : c.destination); fuente.start(t); fuente.stop(t + dur); }
  function nota(tipo, f0, f1, dur, vol, filtro = 'lowpass', c0 = 3000, c1 = 3000, q = 1) { const c = audio(), o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur); voz(o, c, dur, vol, filtro, c0, c1, q); }
  function golpe(dur, vol, filtro, frec) { const c = audio(); if (!RUIDO || RUIDO.sampleRate !== c.sampleRate) { RUIDO = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = RUIDO.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = c.createBufferSource(); n.buffer = RUIDO; voz(n, c, dur, vol, filtro, frec, frec); }
  function funk(n) {                                      // 16 pasos por compás
    const p = n % 16, raiz = [82.4, 82.4, 110, 98][Math.floor(n / 16) % 4];
    if ([0, 3, 10].includes(p)) nota('sine', 130, 45, 0.18, 0.6);
    if (p === 4 || p === 12) { golpe(0.16, 0.35, 'bandpass', 1900); nota('triangle', 210, 150, 0.1, 0.2); }
    golpe(p % 4 === 2 ? 0.09 : 0.03, p % 2 ? 0.05 : 0.1, 'highpass', 8000);
    const bajo = {0: 1, 3: 2, 6: 1, 7: 1.19, 8: 1.335, 11: 2, 14: 1.5}[p];
    if (bajo) nota('sawtooth', raiz * bajo, raiz * bajo * 0.98, 0.16, 0.3, 'lowpass', 1600, 180, 8);      // bajo "slap"
    if ([2, 5, 9, 13, 15].includes(p)) [4, 4.76, 6, 7.12].forEach(k => nota('square', raiz * k, raiz * k, 0.09, 0.03, 'bandpass', p % 2 ? 600 : 2400, p % 2 ? 2400 : 600, 5));   // guitarra wah
  }

  // ---------- Incendio: [segundo en que prende, x, y, z, tamaño] ----------
  const FUEGOS = [[1, 1.25, 2.33, 1.0, 0.3], [1.8, 1.3, 2.33, 1.9, 0.35], [2.6, -1.25, 2.33, 1.0, 0.35], [3.3, 1.9, 2.2, 1.9, 0.5], [4, -1.5, 2.2, 1.9, 0.5], [4.5, -2.3, 2.2, 0.95, 0.55],
    [5, 2.6, 2.2, 1.0, 0.75], [5.2, 0.9, 2.2, 3.05, 0.65], [5.4, -2.4, 2.2, 3.05, 0.8], [5.6, 2.7, 0.02, 2.2, 1.2], [5.9, -2.7, 0.02, 1.4, 1.3], [6.2, 2.5, 2.2, 3.0, 0.7], [6.5, -0.8, 2.2, 3.1, 0.55],
    [6.9, 1.2, 0.02, 4.2, 1.5], [7.3, -1.4, 0.02, 4.4, 1.4], [7.8, -3.9, 0.02, 2.8, 1.8], [8.2, 3.9, 0.02, 0.2, 1.8], [8.8, 3.6, 0.02, 3.8, 2], [9.4, -3.6, 0.02, -1.6, 2.1], [10, 0, 0.02, 5.6, 1.9],
    [10.6, 5.8, 0.02, 2, 2.3], [11.2, -5.8, 0.02, 1, 2.3], [11.8, 3, 0.02, -3.5, 2.5], [12.4, -3, 0.02, -3.8, 2.5]];
  const FLASHES = [0.05, 5, 9, 13, 17, 21, 25];             // destellos blancos tipo foto
  function incendio(S) {
    const llamaTex = lienzo(64, 96, g => { const r = g.createRadialGradient(32, 66, 2, 32, 58, 34); r.addColorStop(0, '#fff'); r.addColorStop(0.45, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(44, 38, 62, 52, 56, 70); g.bezierCurveTo(50, 92, 14, 92, 8, 70); g.bezierCurveTo(2, 52, 20, 38, 32, 2); g.fill(); });
    const sprite = (map, color, suma) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map, color, transparent: true, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending})); S.props.add(sp); return sp; };
    ST.fuegos = FUEGOS.map(([ini, x, y, z, tam]) => {
      const quemado = put(S.props, new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({color: 0x050302, transparent: true, opacity: 0.75, depthWrite: false}), x, y + 0.012, z); quemado.rotation.x = -PI / 2; quemado.castShadow = false;
      return {ini, x, y, z, tam, quemado, lenguas: Array.from({length: 12}, (_, i) => sprite(llamaTex, [0xff3b0a, 0xff8a12, 0xffd23a][i % 3], true)), humo: Array.from({length: 3}, () => sprite(ST.brillo, 0x2a2420, false))};
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1000 * 3), 3));
    ST.ascuas = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xffb030, size: 0.13, map: ST.brillo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); ST.ascuas.frustumCulled = false; S.props.add(ST.ascuas);
    ST.fulgor = [-1, 1, 0].map(q => { const p = new THREE.PointLight(0xff6a18, 0, 14); p.position.set(q * 3, 1.6, q ? 2 : 4.5); S.props.add(p); return p; });
  }
  function moverIncendio(t, S) {
    const activo = S.on('fuego'), P = ST.ascuas.geometry.attributes.position;
    ST.ascuas.visible = activo;
    for (let i = 0; i < P.count; i++) {                    // chispas: salen de la pluma, caen, rebotan y se quedan encendidas
      const periodo = 2.2 + azar(i) * 1.6, reloj = t + azar(i + 1) * periodo, e = reloj % periodo, ciclo = Math.floor(reloj / periodo), k = i + ciclo * 431;
      const a = azar(k) * TAU, v = 0.5 + azar(k + 2) * 2.6, vy = 1 + azar(k + 3) * 3;
      let y = 2.45 + vy * e - 4.9 * e * e; const x = 0.55 + Math.cos(a) * v * Math.min(e, 1.3), z = 1.4 + Math.sin(a) * v * Math.min(e, 1.3);
      const suelo = Math.abs(x) < 3 && z > 0.7 && z < 3.4 ? 2.2 : 0.05;
      if (y < suelo) y = suelo + Math.max(0, 0.18 - (e - 0.8) * 0.4) * Math.abs(Math.sin(e * 14));
      if (t < 0.15 || e > periodo * 0.85 || (i >= 380 && t < 5 + azar(i + 9) * 2)) P.setXYZ(i, 0, -99, 0); else P.setXYZ(i, x, y, z);
    }
    P.needsUpdate = true;
    let calor = 0;
    ST.fuegos.forEach((f, n) => {
      const g = activo ? suave(f.ini, f.ini + 1.8, t) : 0, tam = f.tam * g * (1 + 0.7 * suave(5, 10, t)); calor += tam;
      f.quemado.visible = g > 0; f.quemado.scale.setScalar(0.01 + tam * 0.75);
      f.lenguas.forEach((l, i) => { const e = (t * (1.3 + azar(i + n) * 0.8) + azar(i * 7 + n)) % 1, a = i * 2.4; l.visible = g > 0.02;
        l.position.set(f.x + Math.cos(a) * tam * 0.38 * (1 - e) + Math.sin(t * 7 + i) * 0.05, f.y + tam * (0.2 + e * 1.3), f.z + Math.sin(a) * tam * 0.38 * (1 - e));
        const q = tam * (1 - e * 0.7); l.scale.set(q * 0.7, q * 1.2, 1); l.material.opacity = 0.75 * (1 - e) * Math.min(1, g * 3); });
      f.humo.forEach((h, i) => { const e = (t * 0.3 + i / 3 + n * 0.17) % 1; h.visible = g > 0.3; h.position.set(f.x + Math.sin(i * 3 + t) * 0.4 * e, f.y + 1 + e * 5, f.z); h.scale.setScalar(tam * (0.8 + e * 2.5)); h.material.opacity = 0.22 * (1 - e) * g; });
    });
    ST.fulgor.forEach((l, i) => { l.intensity = Math.min(2.4, calor * 0.13) * (1 + Math.sin(t * 17 + i * 2) * 0.18); });
    if (activo && S.on('musica') && t > ST.previo && t - ST.previo < 0.5) {
      if (Math.random() < Math.min(0.5, calor * 0.03)) golpe(0.02 + Math.random() * 0.03, 0.12, 'highpass', 2500);      // crepitar
      FUEGOS.forEach(f => { if (ST.previo < f[0] && t >= f[0]) golpe(0.9, 0.22, 'lowpass', 700); });                    // se prende
    }
  }

  // ---------- Cámara: [segundo, giro, distancia, altura, miraY, miraZ, fov] ----------
  const C = [[0, 0, 12, 5.2, 3, 0.6, 46], [5, 0.85, 8.5, 4.4, 2.9, 0.9, 42], [9, 1.55, 5.4, 4, 2.6, 1.2, 38], [13, 2.55, 6.4, 7.2, 2.3, 1.3, 46], [17, 3.75, 9.5, 6.2, 3, 0.4, 48], [21, 5.05, 7.8, 3.2, 3.2, 0.6, 42], [25, TAU + 0.12, 6.2, 4.3, 3.6, 0.3, 40], [30, TAU + 0.75, 12, 5.4, 3, 0.6, 46]];
  function curva(t, k) {                                  // Catmull-Rom: pasa por todos los puntos sin tirones
    let i = 0; while (i < C.length - 2 && t >= C[i + 1][0]) i++;
    const a = C[Math.max(0, i - 1)], b = C[i], c = C[i + 1], d = C[Math.min(C.length - 1, i + 2)], h = c[0] - b[0], u = lim((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
    const m1 = (c[k] - a[k]) / (c[0] - a[0]) * h, m2 = (d[k] - b[k]) / (d[0] - b[0]) * h;
    return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2;
  }

  // ---------- Videoclip: cada plano dura 2 tiempos de la música. (e = avance del plano, p = punta de la pluma) ----------
  const PLANOS = {
    macro:    (e, p) => [[p.x - 1.5 + e * 0.6, 3.25, p.z + 1.5 - e * 0.3], [p.x + 0.1, p.y + 0.15, p.z], 36],
    ras:      (e, p) => [[p.x - 0.9 + e * 1.8, 2.66, 3.5 - e * 0.5], [p.x, p.y + 0.25, p.z], 42],
    cenital:  (e, p) => [[0.2 + Math.sin(e * 1.2) * 0.8, 6.4 - e * 1.1, 2.1], [p.x * 0.6, 2.3, 1.35], 40],
    hombro:   (e, p) => [[2.9 - e * 0.9, 6.3 - e * 0.5, -1.5 + e * 0.3], [p.x * 0.7, 2.4, 1.4], 40],
    izq:      (e, p) => [[-4.2 + e * 0.8, 3.9, 3.4 - e * 1.6], [p.x, p.y + 0.4, p.z], 38],
    der:      (e, p) => [[4.6 - e * 0.7, 3.5 + e * 0.8, 0.6 + e * 2.4], [p.x, p.y + 0.5, p.z], 40],
    tintero:  (e) => [[3.1 - e * 0.7, 3.6, 2.9 - e * 0.4], [1.0, 2.75, 1.1], 36],
    pluma:    (e, p) => [[3.6 - e, 4.2 + e * 1.2, 4.2], [p.x + DIR.x * 1.8, p.y + DIR.y * 1.8, p.z + DIR.z * 1.8], 46],
    pagina:   (e) => [[0.55, 4.6 - e * 0.6, 2.7 - e * 0.3], [0.55, 2.3, 1.35], 30 - e * 3],
    frente:   (e, p) => [[1.6 - e * 3.2, 3.5, 6.2 - e], [0, 3, 0.8], 42],
    rostro:   (e) => [[-1.3 + e * 2.6, 3.7, 4.2 - e * 0.6], [0, 3.85, 0], 36],
    giro:     (e) => [[Math.sin(-1.4 + e * 2.8) * 9, 5.4, Math.cos(-1.4 + e * 2.8) * 9], [0, 2.8, 0.8], 46],
    fuego:    (e) => [[-5.5 + e * 2.5, 0.9 + e * 0.5, 6.4 - e], [0, 2.4, 1], 52],
    alto:     (e) => [[5 - e * 4, 8.5, 6 - e * 2], [0, 1.6, 1.2], 50]
  };
  const GUION = ['giro', 'macro', 'pagina', 'frente', 'ras', 'izq', 'macro', 'cenital', 'tintero', 'der', 'rostro', 'pluma', 'hombro', 'pagina', 'ras', 'giro', 'macro', 'tintero', 'fuego', 'izq', 'cenital', 'rostro', 'hombro', 'macro', 'alto', 'fuego', 'giro'];
  const BLOQUE = PASO * 4;                                  // 1 tiempo: entran casi todos los planos

  KD.scenes.escriba = {
    title: 'Escriba medieval',
    duration: DUR,
    background: 0x0d0907,
    fog: [22, 55],
    ownBackground: true, hideFloor: true, pop: false, sway: 0,
    fields: CAMPOS,
    toggles: [{id: 'musica', label: 'Música funk y sonidos', value: true}, {id: 'destellos', label: 'Flash y destellos', value: true}, {id: 'fuego', label: 'Chispas e incendio', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Videoclip (cortes al ritmo)'], ['orbita', 'Órbita suave'], ['0', 'De frente'], ['9', 'Detalle de la pluma'], ['13', 'Sobre el hombro'], ['25', 'Rostro']]}],
    timeline: [{at: 0, gesture: 'escriba', dur: 100000}],

    setup(S) {
      ST = {S, previo: -1, punto: null, lineas: CAMPOS.map(f => String(KD.fields.get(S.sceneName, f)).trim()).filter(Boolean)};
      ST.brillo = lienzo(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
      S.camera.near = 0.1; S.camera.far = 100; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0xffd9b0); L.amb.intensity = 0.32; L.key.intensity = 0; L.back.intensity = 0.2; L.rim.intensity = 0.5;
      const mundo = new THREE.Group(); S.props.add(mundo); sala(mundo); ST.pluma = pluma(mundo);
      S.renderer.shadowMap.enabled = true; S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const sol = new THREE.DirectionalLight(0xffe0b8, 0.75); sol.position.set(5, 11, 7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.03;
      Object.assign(sol.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30}); sol.shadow.camera.updateProjectionMatrix(); S.props.add(sol);
      ST.luces = [[-2.2, 3.8, 1.5, 0.8, 12], [2.5, 4.3, 1.8, 0.5, 10], [0, 2.5, -10.5, 1.4, 24], [-11, 6, 0, 0.7, 20], [11, 6, 0, 0.6, 20]].map(([x, y, z, i, d]) => { const p = new THREE.PointLight(0xff9440, i, d); p.position.set(x, y, z); S.props.add(p); return [p, i]; });
      const sprite = (color, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: ST.brillo, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending})); S.props.add(s); return s; };
      ST.chispas = Array.from({length: 26}, (_, i) => sprite(i % 3 ? 0xffd66b : 0xffffff, 1));
      ST.polvo = Array.from({length: 70}, () => { const s = sprite(0xffe2b0, 0.35); s.scale.set(0.07, 0.07, 1); return s; });
      ST.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false}));
      ST.flash.renderOrder = 20; ST.flash.frustumCulled = false; S.props.add(ST.flash);
      incendio(S);
    },

    update(t, S) {
      if (!ST) return;
      ST.punto = escribir(t);
      const p = punta(t), brilla = S.on('destellos'); ST.pluma.position.copy(p);
      ST.llamas.forEach((f, i) => { const k = f.userData.e * (1 + Math.sin(t * 13 + i * 2.7) * 0.12 + Math.sin(t * 29 + i) * 0.07); f.scale.set(k, k * (1 + Math.sin(t * 17 + i) * 0.15), k); });
      ST.luces.forEach(([l, base], i) => { l.intensity = base * (1 + Math.sin(t * 11 + i * 3) * 0.08 + Math.sin(t * 23 + i) * 0.05); });
      ST.chispas.forEach((s, i) => { const e = (t * 0.9 + azar(i)) % 1, a = i * 2.4; s.visible = brilla; s.position.set(p.x + Math.cos(a) * e * 0.8, p.y + e * (0.5 + azar(i + 1)), p.z + Math.sin(a) * e * 0.8); const k = (1 - e) * 0.22 * (1 + Math.sin(t * 25 + i)); s.scale.set(k, k, 1); });
      ST.polvo.forEach((s, i) => s.position.set((azar(i) - 0.5) * 12 + Math.sin(t * 0.4 + i) * 0.4, 1 + ((azar(i + 1) * 7 + t * 0.15) % 7), (azar(i + 2) - 0.5) * 10));
      moverIncendio(t, S);
      const n = Math.floor(t / PASO);
      if (S.on('musica') && t > ST.previo && t - ST.previo < 0.5 && n !== Math.floor(ST.previo / PASO)) funk(n);
      ST.previo = t;
    },

    camera(t, cam, S) {
      if (!ST) return;
      const sel = S.opt('camara') || 'auto';
      let pos, mira, fov, giro = 0, ultimo;
      if (sel === 'auto') {
        const n = Math.min(GUION.length - 1, Math.floor(t / BLOQUE)), ini = n * BLOQUE, u = lim((t - ini) / BLOQUE), e = 1 - Math.pow(1 - u, 2.4), lado = n % 2 ? 1 : -1;
        [pos, mira, fov] = PLANOS[GUION[n]](e, ST.punto || V(0.6, 2.34, 1.4));
        const latigo = Math.exp(-(t - ini) * 13) * 0.55 * lado;                                  // entrada tipo "whip"
        mira = [mira[0] + latigo, mira[1], mira[2]];
        giro = lado * (n % 3 ? 0.05 : 0.11) * (1 - e * 0.6);                                     // cámara inclinada
        fov -= Math.exp(-(t % (PASO * 4)) * 12) * 1.1;                                           // pulso suave en cada tiempo
        ultimo = Math.floor(n / 4) * 4 * BLOQUE;                                                 // flash cada 4 planos
      } else {
        const k = sel === 'orbita' ? t * RAPIDO : +sel, a = curva(k, 1), r = curva(k, 2);
        pos = [Math.sin(a) * r, curva(k, 3), Math.cos(a) * r]; mira = [0, curva(k, 4), curva(k, 5)]; fov = curva(k, 6);
        ultimo = FLASHES.reduce((a2, f) => (t >= f / RAPIDO ? f / RAPIDO : a2), -9);
      }
      cam.up.set(0, 1, 0); cam.fov = fov * (cam.aspect < 1 ? 1.2 : 1); cam.updateProjectionMatrix();
      cam.position.set(...pos); cam.lookAt(...mira); cam.rotateZ(giro); cam.updateMatrixWorld(); S.rig.head.visible = true;
      const alto = 2 * Math.tan(cam.fov * PI / 360);
      ST.flash.material.opacity = S.on('destellos') ? 0.75 * Math.exp(-(t - ultimo) * 11) : 0;
      ST.flash.position.set(0, 0, -1).applyMatrix4(cam.matrixWorld); ST.flash.quaternion.copy(cam.quaternion); ST.flash.scale.set(alto * cam.aspect, alto, 1);
    }
  };
})();