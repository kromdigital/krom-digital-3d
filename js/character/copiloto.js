// COPILOTO v4: personaje estilo Mii, ajustado con las capturas de referencia (frente, 3/4, perfil y cuerpo completo).
//   · Cabeza ancha y redonda (alto/ancho ≈ 1.17) con la misma profundidad que de ancho (en el perfil es casi una esfera).
//   · Pelo en una sola capa pintada que da la vuelta a toda la cabeza: corona más oscura, flequillo de 5 mechones grandes en punta,
//     y a los costados un casco que baja hasta la altura de la boca (más grueso a la izquierda), con puntas delante y detrás de la oreja.
//   · Orejas chiquitas que asoman del pelo.
//   · Cuerpo: torso de barril (más ancho en la panza), cuello en V con franja verde limón que se afina en punta y corbatita negra,
//     brazos gruesos de punta redonda, manos de bola color crema, piernas gruesas y zapatos chatos.
//   · Expresiones: neutro, burlon, hablar, molesto, sorpresa y feliz (ojos cerrados en arco y sonrisa de línea fina).
// Guárdalo como js/character/copiloto.js (reemplaza al anterior). Se carga igual: después de character.js.
//
// Uso desde una escena:
//   const cop = KD.buildCopiloto();  cop.setGuion(lista, 0);  deport.g.add(cop.root);
//   // en update(t, S):  cop.update(t, {steer: ...});

KD.copiloto = {
  // Asiento derecho del deportivo de conduccion.js. El auto mira hacia -z, por eso yaw = π.
  asiento: {x: 0.9, y: 1.56, z: 0.2, yaw: Math.PI, escala: 0.6},
  lado: 1,          // hacia dónde está el conductor: 1 = a su izquierda · −1 = al otro lado (cambia el signo si mira al lado contrario)
  guion: [
    {at: 1.5, expr: 'hablar',  dur: 3.0},
    {at: 5.0, expr: 'burlon',  dur: 2.0},
    {at: 8.0, expr: 'molesto', dur: 2.5},
    {at: 11.0, expr: 'hablar', dur: 2.5}
  ],
  periodo: 14
};

KD.buildCopiloto = function () {
  const CFG = KD.copiloto, TAU = Math.PI * 2, PI = Math.PI;
  const COL = {piel: 0xf7e2ac, traje: 0x16181a, solapa: 0x22262a, camisa: 0xd8ee4a, corbata: 0x0a0a0d, zapato: 0x060608, boton: 0x050506};
  const M = (c, m = 0.05, r = 0.6) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r});
  const piel = M(COL.piel, 0, 0.5), traje = M(COL.traje, 0.25, 0.5), solapa = M(COL.solapa, 0.25, 0.5), zapato = M(COL.zapato, 0.5, 0.25);
  const camisa = M(COL.camisa, 0.05, 0.45), corbata = M(COL.corbata, 0.2, 0.4), boton = M(COL.boton, 0.3, 0.4);
  camisa.side = corbata.side = solapa.side = THREE.DoubleSide;
  piel.emissive.set(0x4a4026);                                          // un poco de luz propia: la piel no se apaga en las sombras
  const sombra = m => { m.castShadow = true; return m; };
  const cyl = (rt, rb, h, mat, x = 0, y = 0, z = 0) => { const m = sombra(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), mat)); m.position.set(x, y, z); return m; };
  const esf = (r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
  const textura = c => { const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };

  // Origen = el asiento (la pelvis). Hacia arriba crece el cuerpo; las piernas salen hacia +z.
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);

  // ===== Torso de barril: más ancho en la panza, hombros caídos, fondo redondeado =====
  const PERFIL = [[0.001, 0.0], [0.27, 0.025], [0.46, 0.13], [0.56, 0.32], [0.55, 0.6], [0.5, 0.95], [0.4, 1.15], [0.28, 1.25], [0.001, 1.27]];   // [radio, altura]
  const ZT = 0.72;                                                       // el torso es más delgado de frente a espalda que de lado a lado
  const rad = y => {                                                     // radio del torso a una altura (para pegarle la franja y la corbata)
    for (let i = 0; i < PERFIL.length - 1; i++) { const [r0, y0] = PERFIL[i], [r1, y1] = PERFIL[i + 1]; if (y >= y0 && y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); }
    return PERFIL[PERFIL.length - 1][0];
  };
  const torso = sombra(new THREE.Mesh(new THREE.LatheGeometry(PERFIL.map(([r, y]) => new THREE.Vector2(r, y)), 40), traje));
  torso.scale.z = ZT; body.add(torso);
  // Cinta pegada al frente del torso: centro xc(y), ancho w(y), de y0 a y1 (sirve para la camisa, la corbata y las solapas)
  function cinta(xc, w, y0, y1, mat, off) {
    const NY = 28, NX = 6, pos = [], idx = [];
    for (let j = 0; j <= NY; j++) {
      const y = y0 + (y1 - y0) * j / NY, c = xc(y), ww = w(y), R = rad(y);
      for (let i = 0; i <= NX; i++) { const x = c + ww * (i / NX - 0.5), z = Math.sqrt(Math.max(0, R * R - x * x)) * ZT + off; pos.push(x, y, z); }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  const ancho = y => y > 0.82 ? 0.09 + 0.3 * (y - 0.82) / 0.4 : 0.09 * Math.max(0, (y - 0.3) / 0.52);      // franja: ancha en el cuello, se afina hasta la punta (y≈0.3)
  body.add(cinta(() => 0, ancho, 0.3, 1.22, camisa, 0.006),
           cinta(() => 0, y => 0.015 + 0.1 * Math.max(0, (y - 0.82) / 0.35), 0.82, 1.2, corbata, 0.012),          // corbatita negra (en punta hacia abajo)
           cinta(y => -(0.06 + 0.17 * (y - 0.82) / 0.4), () => 0.13, 0.82, 1.22, solapa, 0.004),                   // solapa izquierda
           cinta(y => 0.06 + 0.17 * (y - 0.82) / 0.4, () => 0.13, 0.82, 1.22, solapa, 0.004));                     // solapa derecha
  [0.4, 0.3].forEach(y => body.add(esf(0.025, boton, 0, y, Math.sqrt(Math.max(0, rad(y) ** 2)) * ZT + 0.004, 1, 0.8, 0.5)));   // dos botones

  // ===== Piernas gruesas (sentado: muslo al frente, pantorrilla abajo) y zapatos chatos =====
  [-1, 1].forEach(s => {
    const mu = cyl(0.17, 0.17, 0.85, traje, s * 0.22, 0.17, 0.46); mu.rotation.x = PI / 2; body.add(mu);
    body.add(cyl(0.16, 0.15, 0.7, traje, s * 0.22, -0.2, 0.88),
             esf(0.22, zapato, s * 0.22, -0.58, 1.02, 0.9, 0.42, 1.5));
  });

  // ===== Brazos gruesos de punta redonda, con manos de bola color crema =====
  function brazo(s) {
    const sh = new THREE.Group(); sh.position.set(s * 0.62, 1.06, 0);
    sh.add(esf(0.125, traje, 0, 0, 0), cyl(0.125, 0.12, 0.34, traje, 0, -0.17, 0));
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    el.add(esf(0.12, traje, 0, 0, 0), cyl(0.12, 0.115, 0.3, traje, 0, -0.15, 0), esf(0.165, piel, 0, -0.34, 0, 1, 0.92, 1));
    sh.rotation.z = s * 0.2; body.add(sh); return {sh, el};
  }
  const aL = brazo(-1), aR = brazo(1);

  // ===== Cabeza ancha y redonda =====
  const SX = 1.14, SY = 1.24, SZ = 1.1, TAPER = 0;                       // ancho, alto (casi redonda: alto/ancho ≈ 1.09) y fondo (≈ ancho: de perfil casi es una esfera)
  const P_ARRIBA = 2.1, P_ABAJO = 2.5;                                   // forma: 2 = elipse; más de 2 = más llena (mandíbula ancha y redondeada, no puntiaguda como un huevo)
  const PELO = [[1, [100, 48, 16]], [0.5, [128, 66, 28]], [0.15, [160, 92, 46]], [-0.5, [158, 91, 45]]];   // castaño anaranjado: oscuro arriba → claro en el flequillo
  const pelo = c => {
    for (let i = 0; i < PELO.length - 1; i++) {
      const [a, A] = PELO[i], [b, B] = PELO[i + 1];
      if (c >= b) { const t = Math.max(0, Math.min(1, (a - c) / (a - b))); return A.map((v, j) => (v + (B[j] - v) * t) / 255); }
    }
    return PELO[PELO.length - 1][1].map(v => v / 255);
  };
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
  function huevo(geo, r) {                                               // deforma una esfera de radio r en la cabeza
    const p = geo.attributes.position, n = p.count;
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = y / r, k = 1 + TAPER * ny;
      const pw = ny >= 0 ? P_ARRIBA : P_ABAJO, fs = Math.sqrt(Math.max(0, 1 - ny * ny)), fd = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(ny), pw)), 1 / pw);
      const f = fs > 1e-3 ? fd / fs : 1;                                 // lleva el contorno de la elipse al de la forma más llena
      p.setXYZ(i, x * SX * k * f, y * SY, z * SZ * k * f);
    }
    p.needsUpdate = true; geo.computeVertexNormals(); return geo;
  }

  const head = new THREE.Group(); head.position.set(0, 1.15, 0); body.add(head);    // pivote en el cuello
  const hd = new THREE.Group(); hd.position.y = 1.24; head.add(hd);                  // hd = centro del cráneo
  hd.add(sombra(new THREE.Mesh(huevo(new THREE.SphereGeometry(1, 64, 44), 1), piel)));
  [-1, 1].forEach(s => hd.add(esf(0.15, piel, s * 1.25, -0.28, -0.08, 0.38, 1, 0.95)));   // orejas: discos que asoman por encima del pelo, a los lados, un poco abajo de los ojos

  // --- Pelo: UNA capa pintada que da toda la vuelta a la cabeza (u = phi/2π; el frente está en u = 0.25) ---
  const HR = 1.09, HW = 2048, HH = 736, HT1 = 2.3;                       // θ de 0 a 2.3
  const SPH = HW / TAU, STH = HH / HT1;                                  // px por radián (en phi y en θ)
  const hc = document.createElement('canvas'); hc.width = HW; hc.height = HH;
  const gh = hc.getContext('2d'), hairTex = textura(hc);
  (function dibujarPelo() {
    // d = ángulo medido desde el frente (negativo = lado izquierdo de la pantalla); th = θ
    const X = d => HW * 0.25 + d * SPH, Y = th => th * STH;
    const gr = gh.createLinearGradient(0, 0, 0, HH);
    for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, css(pelo(Math.cos(HT1 * i / 12))));
    // flequillo: [d, θ de la punta] de izquierda a derecha y altura del arco entre cada par
    const PUNTAS = [[-0.98, 1.6], [-0.5, 1.5], [0.0, 1.38], [0.5, 1.32], [1.0, 1.4]], ARCOS = [1.1, 1.08, 1.13, 1.17];
    const arco = (a, b, v, o) => gh.quadraticCurveTo(X((a[0] + b[0]) / 2) + o, Y(2 * v - (a[1] + b[1]) / 2), X(b[0]) + o, Y(b[1]));
    const sup = o => { for (let i = PUNTAS.length - 1; i > 0; i--) arco(PUNTAS[i], PUNTAS[i - 1], ARCOS[i - 1], o); };    // arcos de derecha a izquierda
    const dir = o => { for (let i = 0; i < PUNTAS.length - 1; i++) arco(PUNTAS[i], PUNTAS[i + 1], ARCOS[i], o); };       // arcos de izquierda a derecha
    const Q = (c, p, o) => gh.quadraticCurveTo(X(c[0]) + o, Y(c[1]), X(p[0]) + o, Y(p[1]));
    // borde inferior en los costados y la nuca: puntas largas delante y detrás de la oreja (izquierda más gruesa y larga que la derecha)
    const IZQ = [[-0.95, 1.95, -1.52, 2.3], [-1.78, 1.98, -1.95, 2.05], [-2.15, 2.12, -2.4, 2.28], [-2.7, 2.0, -PI, 2.12]];   // [ctrl d, ctrl θ, d, θ]
    const DER = [[1.02, 1.85, 1.5, 2.22], [1.78, 1.9, 1.95, 1.98], [2.15, 2.05, 2.4, 2.2], [2.7, 2.0, PI, 2.12]];
    const contorno = o => {                                                  // recorre el contorno entero (o = desplazamiento horizontal para el empalme)
      gh.beginPath(); gh.moveTo(X(-PI) + o, 0); gh.lineTo(X(PI) + o, 0); gh.lineTo(X(PI) + o, Y(2.12));
      for (let i = DER.length - 1; i >= 0; i--) {                            // lado derecho, de atrás hacia delante
        const prev = i === 0 ? [PUNTAS[4][0], PUNTAS[4][1]] : [DER[i - 1][2], DER[i - 1][3]];
        gh.quadraticCurveTo(X(DER[i][0]) + o, Y(DER[i][1]), X(prev[0]) + o, Y(prev[1]));
      }
      sup(o);
      IZQ.forEach(p => gh.quadraticCurveTo(X(p[0]) + o, Y(p[1]), X(p[2]) + o, Y(p[3])));   // lado izquierdo, de delante hacia atrás
      gh.lineTo(X(-PI) + o, Y(2.12)); gh.closePath();
    };
    contorno(0); gh.fillStyle = gr; gh.fill();
    // la parte de atrás del contorno cruza el borde de la textura (d = ±π): se repite desplazada para que empalme
    gh.save(); contorno(HW); gh.fillStyle = gr; gh.fill(); contorno(-HW); gh.fillStyle = gr; gh.fill(); gh.restore();
    gh.lineCap = 'round'; gh.lineJoin = 'round';
    // corona más oscura, separada del flequillo por un borde de arcos (como en las capturas)
    const CORONA = [[-0.88, 0.98], [-0.45, 0.92], [0.0, 0.84], [0.45, 0.88], [0.9, 0.96]];
    gh.beginPath(); gh.moveTo(X(-PI), 0); gh.lineTo(X(PI), 0); gh.lineTo(X(PI), Y(0.9)); gh.lineTo(X(1.5), Y(0.95)); gh.lineTo(X(1.0), Y(0.98));
    for (let i = CORONA.length - 1; i > 0; i--) gh.quadraticCurveTo(X((CORONA[i][0] + CORONA[i - 1][0]) / 2), Y(CORONA[i][1] + 0.1), X(CORONA[i - 1][0]), Y(CORONA[i - 1][1]));
    gh.lineTo(X(-1.5), Y(0.92)); gh.lineTo(X(-PI), Y(0.88)); gh.closePath();
    gh.fillStyle = 'rgba(70,30,8,0.42)'; gh.fill();
    const br = gh.createRadialGradient(X(0.1), Y(0.42), 8, X(0.1), Y(0.42), 230);      // brillo suave en la coronilla
    br.addColorStop(0, 'rgba(255,205,150,0.30)'); br.addColorStop(1, 'rgba(255,205,150,0)'); gh.fillStyle = br; gh.fillRect(X(0.1) - 240, 0, 480, Y(1.1));
    const ranura = (d, th, suave) => {                                                  // pliegue que sube hasta la coronilla
      const c = () => { gh.beginPath(); gh.moveTo(X(d), Y(th)); gh.quadraticCurveTo(X(d * 0.8), Y(0.7), X(d * 0.3), Y(0.12)); };
      gh.strokeStyle = `rgba(60,28,8,${suave})`; gh.lineWidth = 38; c(); gh.stroke();
      gh.strokeStyle = 'rgba(60,28,8,0.2)'; gh.lineWidth = 5; c(); gh.stroke();
    };
    PUNTAS.forEach(p => ranura(p[0], p[1] - 0.05, 0.11));
    // pliegues largos en los costados y la nuca (siguen la caída del pelo)
    [-1.5, -1.9, -2.4, -2.9, 1.5, 1.95, 2.45, 2.9].forEach(d => { gh.strokeStyle = 'rgba(60,28,8,0.16)'; gh.lineWidth = 4; gh.beginPath(); gh.moveTo(X(d), Y(1.0)); gh.lineTo(X(d * 1.02), Y(1.9)); gh.stroke(); });
    gh.strokeStyle = 'rgba(110,70,25,0.30)'; gh.lineWidth = 16;                          // sombra del flequillo sobre la frente
    gh.beginPath(); gh.moveTo(X(PUNTAS[0][0]), Y(PUNTAS[0][1]) + 7); dir(0); gh.stroke();
    gh.strokeStyle = 'rgba(60,28,8,0.6)'; gh.lineWidth = 3;                              // contorno fino del flequillo
    gh.beginPath(); gh.moveTo(X(PUNTAS[0][0]), Y(PUNTAS[0][1])); dir(0); gh.stroke();
    hairTex.needsUpdate = true;
  })();
  const pelito = new THREE.Mesh(huevo(new THREE.SphereGeometry(HR, 96, 48, 0, TAU, 0, HT1), HR),
    new THREE.MeshBasicMaterial({map: hairTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}));
  pelito.renderOrder = 2; hd.add(pelito);                                 // se dibuja después de la cara: el flequillo tapa un poco las cejas
  // --- Cara: capa transparente sobre la parte frontal, con un canvas que se redibuja ---
  const FS = 400, FP = 1.0, FT0 = 1.2, FTL = 1.4, FW = 2 * FP * FS, FH = FTL * FS;                         // phi ±1.0 y θ 1.2→2.6
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH;
  const g = cv.getContext('2d'), tex = textura(cv);
  const cara = new THREE.Mesh(huevo(new THREE.SphereGeometry(1.008, 56, 32, PI / 2 - FP, 2 * FP, FT0, FTL), 1.008),
    new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
  cara.renderOrder = 1; hd.add(cara);

  // ===== Dibujo de la cara =====
  const fx = ph => FW / 2 + ph * FS, fy = th => (th - FT0) * FS;
  const XC = FW / 2, EJ = fx(0.365) - XC, Y_OJO = fy(1.67), Y_CEJA = fy(1.40), Y_NAR = fy(1.67), Y_BOCA = fy(2.22);
  const TINTA = '#1d130d', CEJA = '#a05f32';
  const EXPR = {                                                         // ojo = apertura · cierra = ojos cerrados en arco (feliz) · tilt = cejas/ojos enojados (+) o tristes (−) · mueca = boca (−1 enojo … 1 sonrisa) · ancho = media boca (px)
    neutro:   {ojo: 0.78, cierra: 0, tilt: 0.0,  alzaI: 0,  alzaD: 0,  mueca: 0.4,  ladeo: 0, abre: 0.32, mira: 0, ancho: 135, labio: '#4e1a1a'},
    burlon:   {ojo: 0.5,  cierra: 0, tilt: 0.3,  alzaI: 0,  alzaD: 14, mueca: 0.6,  ladeo: 1, abre: 0.4,  mira: 1, ancho: 150, labio: '#4e1a1a'},
    hablar:   {ojo: 0.9,  cierra: 0, tilt: 0.0,  alzaI: 4,  alzaD: 4,  mueca: 0.4,  ladeo: 0, abre: 0.5,  mira: 0, ancho: 160, labio: '#4e1a1a'},
    molesto:  {ojo: 0.45, cierra: 0, tilt: 1.0,  alzaI: 0,  alzaD: 0,  mueca: -0.7, ladeo: 0, abre: 0.14, mira: 1, ancho: 100, labio: '#e98a84'},
    sorpresa: {ojo: 1.2,  cierra: 0, tilt: -0.3, alzaI: 24, alzaD: 24, mueca: 0,    ladeo: 0, abre: 0.9,  mira: 0, ancho: 80,  labio: '#4e1a1a'},
    feliz:    {ojo: 0.62, cierra: 1, tilt: 0.0,  alzaI: 6,  alzaD: 6,  mueca: 0.7,  ladeo: 0, abre: 0,    mira: 0, ancho: 135, labio: '#4e1a1a'}
  };
  const E = Object.assign({}, EXPR.neutro, {parpadeo: 0});               // estado actual (se acerca suavemente al objetivo)

  function ojo(cx, cy, lado, abre, mira, tilt) {                          // ojo de almendra grande: esquinas en punta, párpado grueso, iris grande con brillito
    const rx = 104, O = 125 * abre, hu = O * 0.7, hb = O * 0.3, a = -lado * tilt * 0.16, ca = Math.cos(a), sa = Math.sin(a);   // O = altura de la abertura (px)
    const P = (dx, dy) => [cx + dx * ca - dy * sa, cy + dx * sa + dy * ca];
    const lente = () => { const a0 = P(-rx, 0), u = P(0, -2 * hu), a1 = P(rx, 0), d = P(0, 2 * hb);
      g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(u[0], u[1], a1[0], a1[1]); g.quadraticCurveTo(d[0], d[1], a0[0], a0[1]); g.closePath(); };
    g.save(); lente(); g.clip();
    g.fillStyle = '#fff'; g.fillRect(cx - rx - 10, cy - 150, rx * 2 + 20, 300);
    const ir = P(mira * 34, -hu * 0.1), rd = Math.max(10, O * 0.38);
    g.fillStyle = '#17130f'; g.beginPath(); g.arc(ir[0], ir[1], rd, 0, TAU); g.fill();
    if (abre > 0.6) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ir[0] + rd * 0.3, ir[1] - rd * 0.34, Math.max(5, rd * 0.2), 0, TAU); g.fill(); }   // brillito
    g.restore();
    g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineJoin = 'round';
    const a0 = P(-rx, 0), u = P(0, -2 * hu), a1 = P(rx, 0), d = P(0, 2 * hb);
    g.lineWidth = 5; g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(d[0], d[1], a1[0], a1[1]); g.stroke();             // contorno de abajo, fino
    g.lineWidth = 14; g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(u[0], u[1], a1[0], a1[1]); g.stroke();           // párpado de arriba, grueso
  }
  function ojoCerrado(cx, cy, lado) {                                     // ojo feliz: arco fino hacia arriba (∩), la punta externa baja un poco
    g.strokeStyle = TINTA; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 88, cy + 8 + lado * 6); g.quadraticCurveTo(cx, cy - 50, cx + 88, cy + 12 - lado * 6); g.stroke();
  }
  function ceja(cx, cy, lado, tilt, alza) {                               // lado: -1 izquierda de la pantalla, 1 derecha. Delgada y del color del pelo
    const ix = cx - lado * 80, ox = cx + lado * 96, iy = cy + tilt * 22 - alza, oy = cy - tilt * 8 - alza;
    g.strokeStyle = CEJA; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ox, oy); g.quadraticCurveTo((ix + ox) / 2, Math.min(iy, oy) - 12, ix, iy); g.stroke();
  }
  function dibujar() {
    g.clearRect(0, 0, FW, FH);
    [-1, 1].forEach(lado => {                                             // mejillas durazno, suaves
      const bx = XC + lado * 200, by = fy(1.97), r = g.createRadialGradient(bx, by, 4, bx, by, 80);
      r.addColorStop(0, 'rgba(250,190,140,.5)'); r.addColorStop(1, 'rgba(250,190,140,0)'); g.fillStyle = r; g.fillRect(bx - 84, by - 84, 168, 168);
    });
    const cierra = E.cierra > 0.5, abre = E.ojo * (1 - E.parpadeo * 0.95);
    if (cierra) { ojoCerrado(XC - EJ, Y_OJO, -1); ojoCerrado(XC + EJ, Y_OJO, 1); }
    else { ojo(XC - EJ, Y_OJO, -1, abre, E.mira * 0.5, E.tilt); ojo(XC + EJ, Y_OJO, 1, abre, E.mira * 0.5, E.tilt); }
    ceja(XC - EJ, Y_CEJA, -1, E.tilt, E.alzaI); ceja(XC + EJ, Y_CEJA, 1, E.tilt, E.alzaD);
    // nariz: "J" fina + punto durazno
    g.fillStyle = '#f3c39c'; g.beginPath(); g.arc(XC + 32, Y_NAR + 104, 21, 0, TAU); g.fill();
    g.strokeStyle = TINTA; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(XC + 10, Y_NAR - 14); g.quadraticCurveTo(XC - 12, Y_NAR + 112, XC + 24, Y_NAR + 116); g.stroke();
    // boca de media luna (la boca queda lejos del ecuador de la cabeza: se ensancha y alarga un poco)
    const w = E.ancho, c = E.mueca, a = E.abre, l = E.ladeo * 12;
    const xi = XC - w, xd = XC + w, yi = Y_BOCA - c * 16 + l, yd = Y_BOCA - c * 16 - l, yc = Y_BOCA + c * 16;
    g.strokeStyle = TINTA; g.lineWidth = 6; g.lineJoin = 'round'; g.fillStyle = E.labio;
    if (a > 0.85) {                                                       // boca redonda (solo sorpresa)
      g.beginPath(); g.ellipse(XC, Y_BOCA + 24, 46, 30 + a * 30, 0, 0, TAU); g.fill(); g.stroke();
    } else if (a > 0.03) {
      g.beginPath(); g.moveTo(xi, yi); g.quadraticCurveTo(XC, yc, xd, yd); g.quadraticCurveTo(XC, yc + a * 440, xi, yi); g.closePath(); g.fill(); g.stroke();
    } else { g.lineWidth = 8; g.beginPath(); g.moveTo(xi, yi + 10); g.quadraticCurveTo(XC, yc + 54, xd, yd + 10); g.stroke(); }   // sonrisa de línea fina (feliz)
    tex.needsUpdate = true;
  }

  // ===== Animación =====
  let ultimo = performance.now(), clave = '';
  const cur = {hy: 0, hx: 0, hz: 0};
  const acerca = (a, b, k) => a + (b - a) * k;
  const rig = {root, head, body, arms: {L: aL, R: aR}, guion: CFG.guion, periodo: CFG.periodo, expr: 'neutro'};

  rig.setGuion = (lista, periodo) => { rig.guion = lista || []; if (periodo !== undefined) rig.periodo = periodo; };   // periodo 0 = no se repite
  rig.setExpr = n => { rig.forzada = EXPR[n] ? n : null; };              // fuerza una expresión (null = vuelve al guion)
  rig.sentar = (x, y, z, yaw, escala) => { root.position.set(x, y, z); root.rotation.y = yaw || 0; root.scale.setScalar(escala || 1); };

  // t = tiempo de la escena (s). env = {steer, ax, ay, vy} opcional (curvas y baches del auto → mueven cuerpo y cabeza)
  rig.update = function (t, env) {
    env = env || {};
    const now = performance.now(), dt = Math.min(0.05, Math.max(0.001, (now - ultimo) / 1000)); ultimo = now;
    const k = 1 - Math.exp(-10 * dt);

    // 1) Qué expresión toca
    let ex = rig.forzada || 'neutro';
    if (!rig.forzada && rig.guion.length) {
      const tt = rig.periodo ? ((t % rig.periodo) + rig.periodo) % rig.periodo : t;
      const c = rig.guion.find(c => tt >= c.at && tt < c.at + c.dur); if (c) ex = c.expr;
    }
    rig.expr = ex; const T = EXPR[ex] || EXPR.neutro;

    // 2) Cara: acercar valores, parpadeo, boca que habla
    ['ojo', 'tilt', 'alzaI', 'alzaD', 'mueca', 'ladeo', 'mira', 'ancho'].forEach(p => { E[p] = acerca(E[p], T[p], k); });
    E.labio = T.labio; E.cierra = T.cierra;
    const habla = ex === 'hablar' ? 0.12 + 0.5 * Math.abs(Math.sin(t * 9.5)) * (0.55 + 0.45 * Math.abs(Math.sin(t * 3.1 + 1))) : T.abre;
    E.abre = acerca(E.abre, habla, 1 - Math.exp(-30 * dt));
    const ciclo = t % 3.6; E.parpadeo = ciclo > 3.45 ? 1 - Math.abs((ciclo - 3.525) / 0.075) : 0;
    const key = [E.ojo, E.tilt, E.alzaI, E.alzaD, E.mueca, E.ladeo, E.mira, E.abre, E.parpadeo, E.ancho / 5].map(v => Math.round(v * 20)).join(',') + E.labio + E.cierra;
    if (key !== clave) { clave = key; dibujar(); }

    // 3) Cabeza y cuerpo (mira al conductor cuando se burla o se molesta; cabecea con los baches)
    const c = KD.chasis || {ax: 0, ay: 0, vy: 0}, s = env.steer || 0, lado = CFG.lado;
    const mirar = (ex === 'burlon' || ex === 'molesto') ? 0.55 * lado : 0.12 * Math.sin(t * 0.5);
    cur.hy = acerca(cur.hy, mirar, k * 0.6);
    cur.hx = acerca(cur.hx, Math.max(-0.3, Math.min(0.3, -(env.ax ?? c.ax) * 0.015 - (env.vy ?? c.vy) * 0.6)) + (ex === 'molesto' ? 0.08 : 0), k);
    cur.hz = acerca(cur.hz, -s * 0.08 - (env.ay ?? c.ay) * 0.005 + (ex === 'burlon' ? 0.12 * lado : 0) + (ex === 'feliz' ? 0.06 * lado : 0), k);
    head.rotation.set(cur.hx, cur.hy, cur.hz);
    body.rotation.z = acerca(body.rotation.z, -s * 0.04, k);
    body.position.y = Math.sin(t * 2) * 0.015;                                         // respiración

    // 4) Brazos: manos juntas sobre las piernas; al hablar gesticula con la derecha
    const g1 = ex === 'hablar' ? 1 : 0;
    const gx = g1 * (0.28 * Math.sin(t * 3)), gy = g1 * (0.3 * Math.sin(t * 4 + 1));
    const p = (o, ax, v) => { o.rotation[ax] = acerca(o.rotation[ax], v, k); };
    p(aL.sh, 'x', -0.9); p(aL.sh, 'z', 0.5); p(aL.el, 'x', -1.1);
    p(aR.sh, 'x', -0.9 + gx - g1 * 0.25); p(aR.sh, 'z', -0.5 + g1 * 0.5); p(aR.el, 'x', -1.1 + gy);
  };

  dibujar();
  const A = CFG.asiento; rig.sentar(A.x, A.y, A.z, A.yaw, A.escala);
  return rig;
};